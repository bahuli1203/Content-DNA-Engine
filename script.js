/* ============================================================
   Content DNA Engine — script.js
   All core logic: analysis, generation, consistency checker
   ============================================================ */

'use strict';

/* ── State ──────────────────────────────────────────────── */
let brandProfile = null;

/* ── Demo Content ───────────────────────────────────────── */
const DEMO_CONTENT = `Hey everyone! 🎉 We're SO excited to share something we've been working on for months. Our team genuinely believes this will change how you approach content creation. Seriously, it's a game-changer!

At our company, we're always pushing boundaries and asking ourselves: how can we make this better for our community? That's why we built this — for YOU. Because your growth is our mission. 💪

We are pleased to announce the official launch of our premium analytics suite. This sophisticated platform leverages cutting-edge machine learning to provide actionable insights. The solution has been rigorously tested across enterprise environments.

Hey, quick tip for all you creators out there! 🚀 Wanna grow your audience faster? Stop overthinking and start shipping. Seriously — done is better than perfect, every single time. We've seen this work for hundreds of brands in our community!

Excited to share that our platform hit 100,000 users this week! 🎊 Thank you to every single person who believed in us from day one. We started in a tiny apartment with a big dream, and now... wow. The journey continues! Let's keep building together. 💙

We are delighted to present our quarterly report demonstrating significant growth across all key performance indicators. Revenue increased by 47% year-over-year, exceeding analyst projections. We remain committed to sustainable growth and long-term value creation.`;

/* ── Stop words for keyword extraction ──────────────────── */
const STOP_WORDS = new Set([
  'the','a','an','and','or','but','in','on','at','to','for','of','with',
  'as','is','are','was','were','be','been','being','have','has','had',
  'do','does','did','will','would','could','should','may','might',
  'that','this','these','those','it','its','we','our','you','your',
  'they','their','i','my','he','she','his','her','us','them',
  'not','no','so','if','by','from','up','out','all','more','been',
  'also','just','how','what','when','where','who','which','than',
  'about','after','before','into','through','during','can','ve',
  'am','ll','re','s','t','d','m','em','let','like','get','one','two'
]);

/* ── Casual / Formal keyword banks ─────────────────────── */
const CASUAL_WORDS = [
  'hey','hi','awesome','amazing','love','excited','wow','super','great',
  'cool','nice','literally','seriously','honestly','tbh','btw','fyi',
  'guys','everybody','everyone','quick','tip','wanna','gonna','kinda',
  'sorta','yep','nope','totally','absolutely','insane','crazy','huge',
  'epic','fired up','pumped','stoked','grateful','thrilled','cannot wait',
  'can\'t wait','omg','lol','haha','cheers','let\'s','we\'re','you\'re',
  'it\'s','can\'t','don\'t','won\'t','won\'t','game-changer','game changer'
];

const FORMAL_WORDS = [
  'pleased','announce','present','delighted','inform','ensure','provide',
  'endeavour','endeavor','facilitate','implement','utilize','leverage',
  'comprehensive','sophisticated','rigorous','strategic','indicative',
  'pursuant','herein','aforementioned','furthermore','additionally',
  'consequently','nevertheless','notwithstanding','substantial',
  'significantly','notably','whereas','whereby','thereof','hereafter',
  'commend','distinguished','esteemed','respectfully','accordance',
  'pertaining','regarding','pursuant','hereto','committee','enterprise',
  'operational','deployment','acquisition','stakeholder','synergy','paradigm'
];

/* ── Emoji detection regex ───────────────────────────────── */
const EMOJI_RE = /\p{Emoji_Presentation}|\p{Extended_Pictographic}/gu;

/* ── Utility helpers ─────────────────────────────────────── */
function countEmojis(text) {
  return (text.match(EMOJI_RE) || []).length;
}

function sentences(text) {
  return text.split(/[.!?]+/).map(s => s.trim()).filter(s => s.length > 2);
}

function words(text) {
  return text.toLowerCase()
    .replace(/[^a-z0-9'\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length > 1);
}

function avgWordsPerSentence(text) {
  const sents = sentences(text);
  if (!sents.length) return 0;
  const total = sents.reduce((acc, s) => acc + words(s).length, 0);
  return Math.round(total / sents.length);
}

function topKeywords(text, n = 7) {
  const wds = words(text).filter(w => !STOP_WORDS.has(w) && w.length > 3);
  const freq = {};
  wds.forEach(w => { freq[w] = (freq[w] || 0) + 1; });
  return Object.entries(freq)
    .sort((a, b) => b[1] - a[1])
    .slice(0, n)
    .map(([word]) => word);
}

function formalityScore(text) {
  const wds = words(text);
  if (!wds.length) return 50;
  const lc = text.toLowerCase();
  let casual = 0, formal = 0;
  CASUAL_WORDS.forEach(w => { if (lc.includes(w)) casual++; });
  FORMAL_WORDS.forEach(w => { if (lc.includes(w)) formal++; });
  // base on ratio; range 0 (fully casual) → 100 (fully formal)
  const total = casual + formal;
  if (!total) return 50;
  return Math.round((formal / total) * 100);
}

function uniqueRatio(text) {
  const wds = words(text);
  if (!wds.length) return 0;
  const unique = new Set(wds).size;
  return Math.round((unique / wds.length) * 100);
}

function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

function cap(n, lo, hi) { return clamp(Math.round(n), lo, hi); }

/* ── Tone label from formality score ───────────────────── */
function toneLabel(score) {
  if (score < 30) return { label: '😎 Casual', desc: 'Friendly, conversational, relatable', cls: 'tag' };
  if (score < 50) return { label: '😊 Semi-Casual', desc: 'Warm but approachable', cls: 'tag green' };
  if (score < 70) return { label: '⚖️ Balanced', desc: 'Professional yet human', cls: 'tag yellow' };
  if (score < 85) return { label: '🎩 Semi-Formal', desc: 'Polished and authoritative', cls: 'tag purple' };
  return { label: '🏛️ Formal', desc: 'Corporate, precise, structured', cls: 'tag purple' };
}

/* ── Main Analysis ───────────────────────────────────────── */
function buildProfile(text) {
  const emojiCount = countEmojis(text);
  const wordList   = words(text);
  const totalWords = wordList.length;
  const formality  = formalityScore(text);
  const avgSent    = avgWordsPerSentence(text);
  const emojis_per_100 = totalWords > 0 ? Math.round((emojiCount / totalWords) * 100) : 0;
  const vocab      = uniqueRatio(text);
  const keywords   = topKeywords(text);

  return {
    text,
    formality,
    avgSentenceLen: avgSent,
    emojiCount,
    emojis_per_100,
    totalWords,
    vocab,
    keywords,
    tone: toneLabel(formality),
    // derived complexity: long sentences = complex
    complexity: cap(((avgSent - 5) / 25) * 100, 0, 100),
  };
}

/* ── Loading orchestration ──────────────────────────────── */
function showLoading(title, steps, duration = 2800) {
  const overlay = document.getElementById('loadingOverlay');
  document.getElementById('loadingTitle').textContent = title;
  const stepsEl = document.getElementById('loadingSteps');
  stepsEl.innerHTML = steps.map(s =>
    `<div class="loading-step" data-step="${s}">${s}</div>`
  ).join('');
  overlay.classList.add('active');

  const stepEls = stepsEl.querySelectorAll('.loading-step');
  const interval = duration / (steps.length + 1);
  stepEls.forEach((el, i) => {
    setTimeout(() => el.classList.add('done'), interval * (i + 1));
  });

  return new Promise(res => setTimeout(() => {
    overlay.classList.remove('active');
    res();
  }, duration));
}

/* ── Animate number counter ─────────────────────────────── */
function animateNum(el, target, suffix = '', duration = 1000) {
  const start = Date.now();
  const tick = () => {
    const progress = Math.min((Date.now() - start) / duration, 1);
    const eased = 1 - Math.pow(1 - progress, 3);
    el.textContent = Math.round(eased * target) + suffix;
    if (progress < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}

/* ── Set progress bar ───────────────────────────────────── */
function setProgress(barId, valId, pct, suffix = '%') {
  const pct2 = cap(pct, 0, 100);
  document.getElementById(barId).style.width = pct2 + '%';
  document.getElementById(valId).textContent = pct2 + suffix;
}

/* ── Build keyword tags ─────────────────────────────────── */
function renderKeywords(keywords) {
  const colors = ['', 'green', 'yellow', 'purple', '', 'green', 'purple'];
  return keywords.map((k, i) =>
    `<span class="tag ${colors[i % colors.length]}">🔑 ${k}</span>`
  ).join('');
}

/* ── Style summary text ─────────────────────────────────── */
function buildSummary(p) {
  const toneStr = p.tone.label.replace(/[^\w\s]/g, '').trim();
  const emojiStr = p.emojiCount === 0 ? 'rarely uses emojis' :
    p.emojis_per_100 > 4 ? 'frequently uses emojis to boost engagement' :
    'occasionally sprinkles emojis for personality';
  const sentStr = p.avgSentenceLen <= 10 ? 'short, punchy sentences' :
    p.avgSentenceLen <= 16 ? 'medium-length sentences with clear flow' :
    'longer, detailed sentences with rich context';
  const vocabStr = p.vocab > 60 ? 'a rich, varied vocabulary' :
    p.vocab > 40 ? 'a moderate vocabulary range' :
    'consistent, repetitive language for brand recall';
  return `Your brand communicates in a ${toneStr} tone, crafted with ${sentStr}. ` +
    `It ${emojiStr} and maintains ${vocabStr}. ` +
    `Your top brand keywords — "${p.keywords.slice(0,3).join('", "')}" — anchor your voice and make your content instantly recognisable.`;
}

/* ── ANALYZE BRAND DNA (main entry) ─────────────────────── */
async function analyzeBrandDNA() {
  const text = document.getElementById('contentInput').value.trim();
  if (text.length < 50) {
    showToast('⚠️ Please paste at least a few sentences of content to analyze.', 'warn');
    return;
  }

  await showLoading('Sequencing Brand DNA…', [
    'Tokenizing content samples',
    'Detecting tone signals',
    'Measuring sentence patterns',
    'Extracting brand keywords',
    'Building style fingerprint',
  ]);

  brandProfile = buildProfile(text);
  renderDashboard(brandProfile);
  scrollToSection('dashboard');
  showToast('✅ Brand DNA profile ready!');
  document.getElementById('gen-lock-notice').style.display = 'none';
}

/* ── RENDER DASHBOARD ───────────────────────────────────── */
function renderDashboard(p) {
  const dash = document.getElementById('dashboard');
  dash.style.display = 'block';
  // force reflow then add class
  void dash.offsetHeight;
  dash.classList.add('visible');

  // Stat cards
  document.getElementById('stat-tone').textContent = p.tone.label;
  document.getElementById('stat-tone-desc').textContent = p.tone.desc;
  animateNum(document.getElementById('stat-sent'), p.avgSentenceLen, ' words');
  animateNum(document.getElementById('stat-emoji'), p.emojiCount, ' total');
  document.getElementById('stat-emoji-desc').textContent =
    p.emojis_per_100 + ' per 100 words';
  animateNum(document.getElementById('stat-words'), p.totalWords, '');

  // Tone cursor
  const cursor = document.getElementById('toneCursor');
  cursor.style.left = p.formality + '%';

  // Tone badge
  const tb = document.getElementById('tone-badge');
  tb.textContent = p.tone.label;
  tb.className = 'tag ' + (p.tone.cls || '');

  // Progress bars
  setProgress('pb-formality', 'pv-formality', p.formality);
  setProgress('pb-emoji',     'pv-emoji',     cap(p.emojis_per_100 * 10, 0, 100));
  setProgress('pb-complexity','pv-complexity', p.complexity);
  setProgress('pb-vocab',     'pv-vocab',      p.vocab);

  // Keywords
  document.getElementById('keyword-tags').innerHTML = renderKeywords(p.keywords);

  // Summary
  document.getElementById('summaryText').textContent = buildSummary(p);
}

/* ── CONTENT TEMPLATES ──────────────────────────────────── */
const PLATFORM_HOOKS = {
  linkedin: {
    normal:  (topic) =>
      `I wanted to share some thoughts on ${topic}.\n\nIn today's competitive landscape, understanding this topic deeply can give professionals a real edge. Here are three key insights:\n\n→ Start with the fundamentals\n→ Apply proven frameworks\n→ Iterate based on feedback\n\nWhat's your experience with ${topic}? Let me know in the comments below.`,
    brand:   (topic, p) => linkedinBranded(topic, p),
  },
  instagram: {
    normal:  (topic) =>
      `✨ Today we're talking about ${topic}!\n\nWhether you're just starting out or leveling up your game, there's always something new to discover.\n\nSave this post for later! 👇\n\n#${topic.replace(/\s+/g,'').toLowerCase()} #content #growth #inspiration`,
    brand:   (topic, p) => instagramBranded(topic, p),
  },
  email: {
    normal:  (topic) =>
      `Subject: Important update on ${topic}\n\nHi there,\n\nWe wanted to reach out with some important information about ${topic}.\n\nOver the past few weeks, we've been working hard to bring you something valuable. Today, we're excited to share it with you.\n\nKey highlights:\n• Saves you time\n• Improves results\n• Easy to implement\n\nWe'd love to hear your thoughts.\n\nBest,\nThe Team`,
    brand:   (topic, p) => emailBranded(topic, p),
  },
  twitter: {
    normal:  (topic) =>
      `Hot take on ${topic}: most people overcomplicate it.\n\nHere's what actually works:\n1. Clear goals\n2. Consistent action\n3. Patience\n\nThat's it. Thread 🧵`,
    brand:   (topic, p) => twitterBranded(topic, p),
  },
  blog: {
    normal:  (topic) =>
      `# ${topic.charAt(0).toUpperCase() + topic.slice(1)}: A Complete Guide\n\nIn this post, we'll cover everything you need to know about ${topic}. Whether you're a beginner or an experienced professional, there's something here for everyone.\n\n## Why ${topic} Matters\n\nUnderstanding ${topic} is critical in today's fast-moving environment. Organizations that master this consistently outperform their competitors.\n\n## Getting Started\n\nThe first step is to define your goals clearly. Without a clear direction, any effort you put into ${topic} will be scattered and ineffective.\n\n## Key Strategies\n\nFocus on these three pillars to see results quickly.\n\n## Conclusion\n\nTake action today and you'll see results within weeks.`,
    brand:   (topic, p) => blogBranded(topic, p),
  },
};

function linkedinBranded(topic, p) {
  const casual = p.formality < 50;
  const exclaim = p.formality < 40 ? '!' : '.';
  const intro = casual
    ? `Hey LinkedIn fam${exclaim} Let's talk about ${topic}${exclaim}`
    : `Excited to share some thoughts on ${topic} with this community.`;
  const emojis = p.emojis_per_100 > 2
    ? `\n\n🚀 ${p.keywords[0] ? p.keywords[0].charAt(0).toUpperCase() + p.keywords[0].slice(1) : 'Strategy'} is everything.\n💡 Focus beats volume every time.\n🎯 Results come from ${p.keywords[1] || 'consistency'}.`
    : `\n\n→ ${p.keywords[0] ? p.keywords[0].charAt(0).toUpperCase() + p.keywords[0].slice(1) : 'Strategy'} is everything.\n→ Focus beats volume every time.\n→ ${p.keywords[1] ? p.keywords[1].charAt(0).toUpperCase() + p.keywords[1].slice(1) : 'Results'} come from consistency.`;
  const close = casual
    ? `\n\nDrop your thoughts below — I'd love to hear from you! 💬`
    : `\n\nI welcome your perspectives in the comments below.`;
  return intro + emojis + close;
}

function instagramBranded(topic, p) {
  const casual = p.formality < 50;
  const intro = casual
    ? `Hey${p.emojis_per_100 > 2 ? ' 👋' : '!'} We've been diving deep into ${topic} lately and wow — game-changer stuff ahead${p.emojis_per_100 > 2 ? ' 🔥' : '!'}`
    : `We are delighted to explore ${topic} with our incredible community today.`;
  const kw = p.keywords.slice(0, 3);
  const tags = kw.map(k => `#${k}`).join(' ') + ` #${topic.replace(/\s+/g,'').toLowerCase()}`;
  const cta = casual
    ? `Save this, share it, and let's grow together${p.emojis_per_100 > 2 ? ' 💪✨' : '!'}`
    : `We look forward to your thoughtful responses and continued engagement.`;
  return `${intro}\n\n${cta}\n\n${tags}`;
}

function emailBranded(topic, p) {
  const casual = p.formality < 50;
  const subject = casual
    ? `Heads up — exciting ${topic} news inside${p.emojis_per_100 > 2 ? ' 🎉' : '!'}`
    : `Important Announcement: ${topic}`;
  const greeting = casual ? `Hey there${p.emojis_per_100 > 2 ? ' 👋' : '!'}` : `Dear Valued Subscriber,`;
  const body = casual
    ? `We've been working behind the scenes on something special around ${topic}, and we can't hold it in anymore${p.emojis_per_100 > 2 ? ' 🚀' : '!'}\n\nThis is about ${p.keywords[0] || 'growth'}, ${p.keywords[1] || 'community'}, and making your life better. Seriously — this one's for you${p.emojis_per_100 > 2 ? ' 💙' : '.'}`
    : `We are pleased to present our latest initiative regarding ${topic}. This represents a significant advancement in our commitment to ${p.keywords[0] || 'excellence'} and ${p.keywords[1] || 'innovation'}.`;
  const sign = casual ? `\n\nCheers${p.emojis_per_100 > 2 ? ' 🙌' : ','}\nThe Team` : `\n\nKind regards,\nThe Team`;
  return `Subject: ${subject}\n\n${greeting}\n\n${body}${sign}`;
}

function twitterBranded(topic, p) {
  const casual = p.formality < 50;
  if (casual) {
    return `${p.emojis_per_100 > 2 ? '🔥 ' : ''}Unpopular opinion: ${topic} is simpler than you think.\n\nMost people overcomplicate it. Here's the truth:\n\n${p.keywords.slice(0,2).map((k,i) => `${i+1}. ${k.charAt(0).toUpperCase()+k.slice(1)} matters more than you know`).join('\n')}\n\n${p.emojis_per_100 > 2 ? 'Drop a 🧬 if you agree' : 'Retweet if you agree'}`;
  }
  return `We are sharing our perspective on ${topic}.\n\n${p.keywords.slice(0,2).map((k,i)=>`${i+1}. ${k.charAt(0).toUpperCase()+k.slice(1)} drives measurable results`).join('\n')}\n\nWe welcome your professional insights.`;
}

function blogBranded(topic, p) {
  const casual = p.formality < 50;
  const title = casual
    ? `The Honest Truth About ${topic.charAt(0).toUpperCase()+topic.slice(1)} (We Learned This the Hard Way)`
    : `A Comprehensive Analysis of ${topic.charAt(0).toUpperCase()+topic.slice(1)}`;
  const intro = casual
    ? `${p.emojis_per_100 > 2 ? '👋 ' : ''}Hey, we're not going to sugarcoat it. ${topic} is one of those topics that looks simple on the surface but goes deep once you actually commit. We've been in the trenches with this one, and today we're sharing everything.`
    : `This article presents a thorough examination of ${topic}, drawing upon our extensive research and professional expertise in this domain.`;
  const kw = p.keywords[0] || 'strategy';
  return `# ${title}\n\n${intro}\n\n## Why ${kw.charAt(0).toUpperCase()+kw.slice(1)} is the Foundation\n\n${casual ? `Everything starts here. Seriously — get the ${kw} right and the rest clicks into place.` : `${kw.charAt(0).toUpperCase()+kw.slice(1)} constitutes the foundational element upon which all subsequent outcomes depend.`}\n\n## The Framework That Works\n\n${casual ? `We tested this across our community and the results were honestly wild${p.emojis_per_100>2?' 🔥':''}. Here's what we found:` : `Following rigorous analysis, we determined the following framework to be most effective:`}\n\n1. Start with clear intent\n2. Execute with ${casual?'brutal':'consistent'} consistency\n3. Measure${casual?' everything':' all key performance indicators'}\n\n## Conclusion\n\n${casual ? `Your move${p.emojis_per_100>2?' 🚀':''}. Go build something amazing.` : `We trust this analysis provides meaningful guidance for your professional endeavours.`}`;
}

/* ── GENERATE CONTENT ────────────────────────────────────── */
async function generateContent() {
  const topic = document.getElementById('genTopic').value.trim();
  if (!topic) {
    showToast('⚠️ Please enter a topic first.', 'warn');
    return;
  }

  const platform = document.getElementById('genPlatform').value;
  const toneOverride = parseInt(document.getElementById('genTone').value);

  await showLoading('Generating Content…', [
    'Selecting platform template',
    'Applying brand parameters',
    'Crafting brand-matched version',
  ], 1800);

  const templates = PLATFORM_HOOKS[platform] || PLATFORM_HOOKS.linkedin;
  const normalText = templates.normal(topic);

  // Use brand profile if available, else create a synthetic one from tone slider
  const profile = brandProfile || {
    formality: toneOverride,
    keywords: [topic, 'growth', 'community', 'results', 'impact'],
    emojis_per_100: toneOverride < 50 ? 4 : 0,
    tone: toneLabel(toneOverride),
  };

  // Blend tone override with brand formality
  const blendedProfile = brandProfile
    ? { ...profile, formality: Math.round((profile.formality + toneOverride) / 2) }
    : profile;

  const brandedText = templates.brand(topic, blendedProfile);

  document.getElementById('gen-placeholder').style.display = 'none';
  const output = document.getElementById('compare-output');
  output.style.display = 'block';
  output.style.animation = 'slideUp 0.5s ease';

  document.getElementById('normal-content').textContent = normalText;
  document.getElementById('brand-content').textContent  = brandedText;

  if (!brandProfile) {
    document.getElementById('gen-lock-notice').style.display = 'block';
  }

  showToast('✅ Content generated!');
}

/* ── CHECK CONSISTENCY ───────────────────────────────────── */
async function checkConsistency() {
  const text = document.getElementById('checkerInput').value.trim();
  if (text.length < 20) {
    showToast('⚠️ Please paste some content to check.', 'warn');
    return;
  }

  if (!brandProfile) {
    showToast('⚠️ Analyze your brand DNA first (Section 1).', 'warn');
    return;
  }

  await showLoading('Checking Brand Fit…', [
    'Parsing content structure',
    'Comparing tone signature',
    'Scoring keyword alignment',
  ], 1600);

  const checked = buildProfile(text);
  const score   = computeMatchScore(brandProfile, checked);

  renderCheckerResults(score, brandProfile, checked);
  document.getElementById('checker-placeholder').style.display = 'none';
  const res = document.getElementById('checker-results');
  res.style.display = 'block';
  res.style.animation = 'slideUp 0.5s ease';

  showToast(`🧬 Brand match: ${score}%`);
}

/* ── Score computation ───────────────────────────────────── */
function computeMatchScore(brand, content) {
  // Tone similarity (0–40 pts)
  const toneDiff  = Math.abs(brand.formality - content.formality);
  const toneScore = Math.round((1 - toneDiff / 100) * 40);

  // Sentence length similarity (0–25 pts)
  const sentDiff  = Math.abs(brand.avgSentenceLen - content.avgSentenceLen);
  const sentScore = Math.round(Math.max(0, 1 - sentDiff / 20) * 25);

  // Keyword overlap (0–25 pts)
  const brandKW   = new Set(brand.keywords);
  const overlap   = content.keywords.filter(k => brandKW.has(k)).length;
  const kwScore   = Math.round((overlap / Math.max(brand.keywords.length, 1)) * 25);

  // Emoji density similarity (0–10 pts)
  const eDiff    = Math.abs(brand.emojis_per_100 - content.emojis_per_100);
  const emojiScore = Math.round(Math.max(0, 1 - eDiff / 10) * 10);

  return cap(toneScore + sentScore + kwScore + emojiScore, 0, 100);
}

/* ── Render checker results ─────────────────────────────── */
function renderCheckerResults(score, brand, content) {
  // Animate score ring (circumference = 2π×57 ≈ 358)
  const circum = 2 * Math.PI * 57;
  const circle = document.getElementById('scoreCircle');
  circle.style.strokeDasharray = circum;
  circle.style.strokeDashoffset = circum;
  void circle.offsetHeight;
  circle.style.strokeDashoffset = circum - (circum * score / 100);

  // Animate number
  animateNum(document.getElementById('scoreNum'), score, '%');

  // Detail cards
  const toneDiff = brand.formality - content.formality;
  const sentDiff = brand.avgSentenceLen - content.avgSentenceLen;
  const brandKW  = new Set(brand.keywords);
  const missingKW = brand.keywords.filter(k => !content.keywords.includes(k));
  const overlapKW = brand.keywords.filter(k => content.keywords.includes(k));

  const toneStatus = Math.abs(toneDiff) < 15 ? '✅ Tone Match' :
    toneDiff > 0 ? '⬆️ More Formal Than Brand' : '⬇️ More Casual Than Brand';
  const sentStatus = Math.abs(sentDiff) < 4 ? '✅ Length Match' :
    sentDiff > 0 ? `✂️ Sentences too short (${Math.abs(sentDiff)} words shorter)` :
    `📜 Sentences too long (${Math.abs(sentDiff)} words longer)`;

  document.getElementById('checker-detail-cards').innerHTML = `
    <div class="detail-card">
      <div class="detail-title">🎯 Tone</div>
      <div class="detail-value">
        Brand: <strong>${brand.tone.label}</strong><br/>
        Content: <strong>${content.tone.label}</strong><br/>
        <span style="color:${Math.abs(toneDiff)<15?'var(--green)':'var(--yellow)'}">${toneStatus}</span>
      </div>
    </div>
    <div class="detail-card">
      <div class="detail-title">📏 Sentence Length</div>
      <div class="detail-value">
        Brand avg: <strong>${brand.avgSentenceLen} words</strong><br/>
        Content avg: <strong>${content.avgSentenceLen} words</strong><br/>
        <span style="color:${Math.abs(sentDiff)<4?'var(--green)':'var(--yellow)'}">${sentStatus}</span>
      </div>
    </div>
    <div class="detail-card">
      <div class="detail-title">🔑 Keywords</div>
      <div class="detail-value">
        Matched: <strong>${overlapKW.length}</strong> / ${brand.keywords.length}<br/>
        Missing: <strong>${missingKW.join(', ') || 'None!'}</strong>
      </div>
    </div>
    <div class="detail-card">
      <div class="detail-title">😊 Emoji Usage</div>
      <div class="detail-value">
        Brand: <strong>${brand.emojis_per_100} / 100 words</strong><br/>
        Content: <strong>${content.emojis_per_100} / 100 words</strong><br/>
        <span style="color:${Math.abs(brand.emojis_per_100-content.emojis_per_100)<=2?'var(--green)':'var(--yellow)'}">${Math.abs(brand.emojis_per_100-content.emojis_per_100)<=2?'✅ Emoji density match':'⚠️ Adjust emoji frequency'}</span>
      </div>
    </div>
  `;

  // Suggestions
  const suggestions = [];
  if (Math.abs(toneDiff) >= 15) {
    suggestions.push({
      cls: 'warn',
      icon: '⚠️',
      text: toneDiff > 0
        ? `Your content sounds more casual than your brand. Add formal language or remove slang to align better.`
        : `Your content sounds more formal than your brand. Use more conversational language and contractions.`
    });
  }
  if (Math.abs(sentDiff) >= 4) {
    suggestions.push({
      cls: sentDiff > 0 ? 'warn' : 'warn',
      icon: '📏',
      text: sentDiff > 0
        ? `Sentences average ${content.avgSentenceLen} words — your brand uses ~${brand.avgSentenceLen}. Try expanding sentences for richer context.`
        : `Sentences average ${content.avgSentenceLen} words — your brand prefers ~${brand.avgSentenceLen}. Consider shorter, punchier sentences.`
    });
  }
  if (missingKW.length > 0) {
    suggestions.push({
      cls: 'warn',
      icon: '🔑',
      text: `Missing brand keywords: "${missingKW.slice(0,4).join('", "')}". Weave these in naturally to reinforce brand voice.`
    });
  }
  if (Math.abs(brand.emojis_per_100 - content.emojis_per_100) > 2) {
    const need = brand.emojis_per_100 > content.emojis_per_100;
    suggestions.push({
      cls: 'warn',
      icon: '😊',
      text: need
        ? `Your brand uses more emojis (${brand.emojis_per_100}/100 words). Add a few to match the brand's personality.`
        : `Your brand uses fewer emojis. Reduce emoji frequency to stay on-brand.`
    });
  }
  if (score >= 80) {
    suggestions.push({
      cls: 'good',
      icon: '🎉',
      text: `Great match! This content is well-aligned with your brand's DNA. Minor tweaks only.`
    });
  }
  if (!suggestions.length) {
    suggestions.push({
      cls: 'good',
      icon: '✅',
      text: `Excellent! This content strongly reflects your brand's voice and style.`
    });
  }

  document.getElementById('suggestion-list').innerHTML = suggestions.map(s =>
    `<div class="suggestion-item ${s.cls}">
      <span class="suggestion-icon">${s.icon}</span>
      <span>${s.text}</span>
    </div>`
  ).join('');
}

/* ── DEMO MODE ───────────────────────────────────────────── */
function loadDemo() {
  document.getElementById('contentInput').value = DEMO_CONTENT;
  updateCharCount();
  scrollToSection('upload');
  showToast('⚡ Demo content loaded! Click "Analyze Brand DNA" to continue.');
}

/* ── Utility UI ─────────────────────────────────────────── */
function scrollToSection(id) {
  const el = document.getElementById(id);
  if (!el) return;
  const y = el.getBoundingClientRect().top + window.scrollY - 80;
  window.scrollTo({ top: y, behavior: 'smooth' });
  // update both navs
  ['upload','dashboard','generator','checker'].forEach(s => {
    const nav  = document.getElementById('nav-'  + s);
    const snav = document.getElementById('snav-' + s);
    if (nav)  nav.classList.toggle('active', s === id);
    if (snav) snav.classList.toggle('active', s === id);
  });
}

function clearContent() {
  document.getElementById('contentInput').value = '';
  updateCharCount();
}

function clearChecker() {
  document.getElementById('checkerInput').value = '';
  document.getElementById('checker-placeholder').style.display = 'flex';
  document.getElementById('checker-results').style.display = 'none';
}

function updateCharCount() {
  const v = document.getElementById('contentInput').value;
  document.getElementById('charCount').textContent = v.length.toLocaleString();
}

let toastTimer;
function showToast(msg, type = 'success') {
  const toast = document.getElementById('toast');
  document.getElementById('toastMsg').textContent = msg;
  document.getElementById('toastIcon').textContent = type === 'warn' ? '⚠️' : '✅';
  toast.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('show'), 3500);
}

function copyText(id) {
  const text = document.getElementById(id).textContent;
  navigator.clipboard.writeText(text).then(() => {
    showToast('📋 Copied to clipboard!');
  }).catch(() => {
    showToast('⚠️ Copy failed — please select and copy manually.', 'warn');
  });
}

/* ── Scroll-based nav highlight ─────────────────────────── */
function updateNavOnScroll() {
  const sections = ['upload','dashboard','generator','checker'];
  const offset = 120;
  let current = 'upload';
  sections.forEach(id => {
    const el = document.getElementById(id);
    if (el && el.getBoundingClientRect().top <= offset) current = id;
  });
  sections.forEach(id => {
    const nav  = document.getElementById('nav-'  + id);
    const snav = document.getElementById('snav-' + id);
    if (nav)  nav.classList.toggle('active', id === current);
    if (snav) snav.classList.toggle('active', id === current);
  });
}

/* ── Init ────────────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  document.getElementById('contentInput').addEventListener('input', updateCharCount);
  window.addEventListener('scroll', updateNavOnScroll, { passive: true });
});
