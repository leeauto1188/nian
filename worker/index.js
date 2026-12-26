/**
 * Cloudflare Worker entry for 「念 · 每日随想空间工作台」 Online Preview.
 * - Serves built Vite SPA static assets via env.ASSETS
 * - Signals cloud-preview storage mode via /api/state (browser localStorage + Markdown export)
 * - Proxies /api/ai/models and /api/ai/assist via native fetch so Gemini / OpenAI APIs work cleanly without CORS issues
 */

function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store',
    },
  });
}

async function handleListModels(config) {
  const provider = config?.provider || 'gemini';
  const apiKey = (config?.apiKey || '').trim();
  if (!apiKey) {
    throw new Error('请先填写 API Key 再检测可用模型。');
  }

  if (provider === 'gemini') {
    const baseUrl = (config.baseUrl || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '');
    const url = `${baseUrl}/v1beta/models?key=${encodeURIComponent(apiKey)}&pageSize=100`;
    const res = await fetch(url);
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data?.error?.message || `HTTP ${res.status}`);
    }
    return (data.models || [])
      .filter((m) => Array.isArray(m.supportedGenerationMethods) && m.supportedGenerationMethods.includes('generateContent'))
      .map((m) => String(m.name || '').replace(/^models\//, ''))
      .filter((name) => name && /gemini/i.test(name));
  }

  const baseUrl = (config.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const url = baseUrl.endsWith('/models') ? baseUrl : `${baseUrl}/models`;
  const res = await fetch(url, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error?.message || `HTTP ${res.status}`);
  }
  return (data.data || []).map((m) => m.id).filter(Boolean).slice(0, 60);
}

async function handleAssistAI(body) {
  const {
    config,
    instruction,
    currentNote: note,
    selection,
    themes = [],
    otherNotes = [],
    assistantName = '念伴',
  } = body || {};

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
    const model = (config.model || 'gemini-helium').trim().replace(/^models\//, '');
    const baseUrl = (config.baseUrl || 'https://generativelanguage.googleapis.com').replace(/\/+$/, '');
    const url = `${baseUrl}/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`;

    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents: [{ role: 'user', parts: [{ text: userMessage }] }],
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      const rawErr = data?.error?.message || `HTTP ${res.status}`;
      if (res.status === 429 && /limit:\s*0/i.test(rawErr)) {
        throw new Error(
          `该模型在当前 API Key 的免费额度（Free Tier）下限额为 0。请切换为 gemini-helium、gemini-4-hydrogen 或 gemini-3.8-flash，或开通付费计费。\n\n原始信息：${rawErr}`
        );
      }
      throw new Error(`AI 接口返回错误 (${res.status}): ${rawErr}`);
    }
    const text =
      data?.candidates?.[0]?.content?.parts
        ?.map((p) => p.text || '')
        .join('')
        .trim() || '';
    if (!text) throw new Error('Gemini 未返回文本内容。');
    return { reply: text, model };
  }

  const model = (config.model || 'gpt-4o-mini').trim();
  const baseUrl = (config.baseUrl || 'https://api.openai.com/v1').replace(/\/+$/, '');
  const url = baseUrl.endsWith('/chat/completions') ? baseUrl : `${baseUrl}/chat/completions`;
  const res = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${apiKey}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: 'system', content: systemPrompt },
        { role: 'user', content: userMessage },
      ],
    }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(`AI 接口返回错误 (${res.status}): ${data?.error?.message || res.statusText}`);
  }
  const text = data?.choices?.[0]?.message?.content?.trim() || '';
  if (!text) throw new Error('AI 接口未返回有效文本内容。');
  return { reply: text, model };
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === '/api/health') {
      return jsonResponse({ ok: true, mode: 'cloud-preview' });
    }

    if (url.pathname === '/api/state' && request.method === 'GET') {
      return jsonResponse({ mode: 'cloud-preview' });
    }

    if (url.pathname === '/api/ai/models' && request.method === 'POST') {
      try {
        const body = await request.json();
        const models = await handleListModels(body?.config);
        return jsonResponse({ models });
      } catch (err) {
        console.error(JSON.stringify({ event: 'ai_models_error', message: err.message }));
        return jsonResponse({ error: err.message }, 400);
      }
    }

    if (url.pathname === '/api/ai/assist' && request.method === 'POST') {
      try {
        const body = await request.json();
        const result = await handleAssistAI(body);
        return jsonResponse(result);
      } catch (err) {
        console.error(JSON.stringify({ event: 'ai_assist_error', message: err.message }));
        return jsonResponse({ error: err.message }, 400);
      }
    }

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not Found', { status: 404 });
  },
};
