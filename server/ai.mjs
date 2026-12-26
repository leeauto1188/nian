import http from 'node:http';
import https from 'node:https';
import { URL } from 'node:url';

function requestJson(method, urlStr, headers, bodyObj, timeoutMs = 60000) {
  return new Promise((resolve, reject) => {
    let parsed;
    try {
      parsed = new URL(urlStr);
    } catch {
      return reject(new Error(`无效的 API 地址: ${urlStr}`));
    }

    const payload = bodyObj != null ? JSON.stringify(bodyObj) : null;
    const lib = parsed.protocol === 'http:' ? http : https;
    const reqHeaders = { ...headers };
    if (payload != null) {
      reqHeaders['Content-Type'] = 'application/json';
      reqHeaders['Content-Length'] = Buffer.byteLength(payload);
    }

    const req = lib.request(
      {
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'http:' ? 80 : 443),
        path: parsed.pathname + parsed.search,
        method,
        headers: reqHeaders,
        timeout: timeoutMs,
      },
      (res) => {
        let chunks = '';
        res.setEncoding('utf8');
        res.on('data', (d) => {
          chunks += d;
        });
        res.on('end', () => {
          let json = null;
          try {
            json = JSON.parse(chunks);
          } catch {
            // keep raw text
          }
          if (res.statusCode >= 200 && res.statusCode < 300) {
            resolve({ status: res.statusCode, data: json, raw: chunks });
          } else {
            const rawErr =
              json?.error?.message ||
              json?.message ||
              chunks.slice(0, 400) ||
              `HTTP ${res.statusCode}`;

            if (res.statusCode === 429 && /limit:\s*0/i.test(rawErr)) {
              return reject(
                new Error(
                  `该模型在当前 API Key 的免费额度（Free Tier）下限额为 0（不支持免费调用）。请在设置里切换为 gemini-3.6-flash 或 gemini-3.5-flash-lite，或为该 Key 开通付费计费后再使用。\n\n原始信息：${rawErr}`
                )
              );
            }
            reject(new Error(`AI 接口返回错误 (${res.statusCode}): ${rawErr}`));
          }
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error('请求 AI 接口超时，请检查网络或代理设置'));
    });
    req.on('error', (err) => {
      reject(new Error(`连接 AI 接口失败: ${err.message}`));
    });
    if (payload != null) req.write(payload);
    req.end();
  });
}

export async function listAvailableModels(config) {
  const provider = config?.provider || 'gemini';
  const apiKey = (config?.apiKey || '').trim();
  if (!apiKey) {
    throw new Error('请先填写 API Key 再检测可用模型。');
  }

  if (provider === 'gemini') {
    const baseUrl = (config.baseUrl || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '');
    const url = `${baseUrl}/v1beta/models?key=${encodeURIComponent(apiKey)}&pageSize=100`;
    const res = await requestJson('GET', url, {}, null, 20000);
    const models = (res.data?.models || [])
      .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
      .map((m) => String(m.name || '').replace(/^models\//, ''))
      .filter((name) => name && /gemini/i.test(name));
    return models;
  }

  const baseUrl = (config.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const url = baseUrl.endsWith('/models') ? baseUrl : `${baseUrl}/models`;
  const res = await requestJson('GET', url, { Authorization: `Bearer ${apiKey}` }, null, 20000);
  const models = (res.data?.data || [])
    .map((m) => m.id)
    .filter(Boolean)
    .slice(0, 60);
  return models;
}

export async function callAICompanion({
  config,
  instruction,
  note,
  selection,
  themes = [],
  otherNotes = [],
  assistantName = '念伴',
}) {
  const provider = config?.provider || 'gemini';
  const apiKey = (config?.apiKey || '').trim();
  if (!apiKey) {
    throw new Error('尚未配置 API Key。请点击左上角「设置」填写 Gemini 或 OpenAI 兼容接口密钥，或使用底部的「自己接着写」「先留着」「复制」离线工作。');
  }

  const themeListStr = themes
    .map((t) => `- ${t.id}: #${t.number} ${t.name}（${t.fullTitle || t.name}）`)
    .join('\n');

  const recentContextStr = otherNotes
    .filter((n) => n.id !== note?.id)
    .slice(0, 12)
    .map((n) => `· [${n.date}]《${n.title}》: ${(n.content || '').replace(/\s+/g, ' ').slice(0, 90)}`)
    .join('\n');

  const systemPrompt = [
    `你是「${assistantName}」，一位温和、敏锐、克制的个人每日随想协作伙伴。`,
    `你的职责不是替用户写日记，而是帮用户追问深挖、补充资料/案例、串联旧念头、整理归类或轻度打磨表达。`,
    `规则：`,
    `1. 保持中文自然真诚的口吻，避免空洞鸡汤和过度结构化的套话。`,
    `2. 如果用户让你补写/扩写/修改段落，请直接给出可直接放进正文的流畅文本，不要加“好的，以下是...”之类的开场白，方便用户一键插入正文（系统会自动标记三色溯源）。`,
    `3. 如果用户询问如何归类当前随想，可从以下现有主题楼中选择最合适的一个，或建议一个新主题名：\n${themeListStr || '（暂无主题）'}`,
    `4. 如果你发现用户的当前随想和历史随想有关联，可以自然提及对应的《标题》。`,
  ].join('\n');

  const userParts = [
    `【当前随想】`,
    `标题：${note?.title || '无题'}`,
    `日期：${note?.date || ''}`,
    `正文：\n${note?.content || '（目前为空）'}`,
  ];

  if (selection && selection.trim()) {
    userParts.push(`\n【用户当前选中的片段】\n${selection.trim()}`);
  }

  if (recentContextStr) {
    userParts.push(`\n【用户最近写过的其他随想（供串联参考）】\n${recentContextStr}`);
  }

  userParts.push(`\n【用户对你说】\n${instruction}`);
  const userMessage = userParts.join('\n');

  if (provider === 'gemini') {
    const model = (config.model || 'gemini-3.6-flash').trim().replace(/^models\//, '');
    const baseUrl = (config.baseUrl || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '');
    const url = `${baseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    // Note: omit deprecated sampling parameters (temperature/top_p/top_k) for full Gemini 3.5/3.6/4 compatibility
    const res = await requestJson('POST', url, {}, {
      systemInstruction: {
        parts: [{ text: systemPrompt }],
      },
      contents: [
        {
          role: 'user',
          parts: [{ text: userMessage }],
        },
      ],
    });

    const text =
      res.data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim() || '';

    if (!text) {
      throw new Error('Gemini 未返回文本内容，请检查模型名称或配额。');
    }
    return { reply: text, model };
  }

  // OpenAI-compatible (OpenAI / DeepSeek / Kimi / OpenRouter / SiliconFlow / Local)
  const model = (config.model || 'gpt-4o-mini').trim();
  const baseUrl = (config.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const url = baseUrl.endsWith('/chat/completions') ? baseUrl : `${baseUrl}/chat/completions`;

  const res = await requestJson(
    'POST',
    url,
    {
      Authorization: `Bearer ${apiKey}`,
    },
    {
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
    }
  );

  const text = res.data?.choices?.[0]?.message?.content?.trim() || '';
  if (!text) {
    throw new Error('AI 接口未返回有效文本内容。');
  }
  return { reply: text, model };
}
