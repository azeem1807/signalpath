const { formatEducationEntry } = require('./dataStore');
const VALID_TONES = ['builder', 'internship', 'product_note'];

function countWords(text) {
  return String(text || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean).length;
}

function getGreetingFirstName(fullName = '') {
  const cleaned = String(fullName || '')
    .replace(/^(Dr\.?|Mr\.?|Ms\.?|Mrs\.?|Prof\.?)\s+/i, '')
    .trim();
  const first = cleaned.split(/\s+/)[0];
  return first || 'there';
}

function truncateClause(text, maxWords = 18) {
  const words = String(text || '')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .filter(Boolean);
  if (words.length <= maxWords) return words.join(' ').replace(/[.,;]+$/, '');
  return words.slice(0, maxWords).join(' ').replace(/[.,;]+$/, '');
}

function collectGroundedContext({ profile = {}, founder = {}, startup = {}, match = {} }) {
  const startupName = startup.name || founder.startupName || 'your team';
  const founderName = founder.name || 'Founder';
  const founderFirst = getGreetingFirstName(founderName);
  const category = startup.category || '';
  const stage = startup.stage || '';
  const startupSummary = truncateClause(startup.productSummary || startup.description || '', 18);
  const sourceUrl = startup.sourceUrl || founder.sourceUrl || startup.websiteUrl || '';
  const websiteUrl = startup.websiteUrl || founder.websiteUrl || '';

  const matchedSkills =
    (match.breakdown && match.breakdown.skillsOverlap && match.breakdown.skillsOverlap.matched) || [];
  const topSkills = (matchedSkills.length > 0 ? matchedSkills : profile.skills || []).slice(0, 4);

  const projects = Array.isArray(profile.projects) ? profile.projects : [];
  const alignedTitle =
    match.breakdown &&
    match.breakdown.projectsAndDomain &&
    match.breakdown.projectsAndDomain.alignedProjects &&
    match.breakdown.projectsAndDomain.alignedProjects[0];

  const featuredProject =
    (alignedTitle && projects.find((p) => p.title === alignedTitle)) || projects[0] || null;

  const educationList = Array.isArray(profile.education)
    ? profile.education
    : profile.education
      ? [profile.education]
      : [];
  const formattedEdu = educationList[0] ? formatEducationEntry(educationList[0]) : '';
  const educationLine = formattedEdu ? truncateClause(formattedEdu, 10) : '';

  const targetRoles = Array.isArray(profile.targetRoles) ? profile.targetRoles : [];
  const startupRoles = Array.isArray(startup.targetRoles) ? startup.targetRoles : [];
  const roleHint = targetRoles[0] || startupRoles[0] || 'engineering';

  const focusAreas = Array.isArray(founder.focusAreas) ? founder.focusAreas.slice(0, 2) : [];
  const senderName = String(profile.name || '').trim() || 'Candidate';
  const senderHeadline = truncateClause(profile.headline || '', 10);

  const groundedFacts = [];
  if (startupName) {
    groundedFacts.push(
      `Startup: ${startupName}${category ? ` (${category}${stage ? `, ${stage}` : ''})` : ''}${sourceUrl ? ` — ${sourceUrl}` : ''}`
    );
  }
  if (startupSummary) {
    groundedFacts.push(`Product context: ${startupSummary}`);
  }
  if (founderName) {
    groundedFacts.push(
      `Founder: ${founderName} (${founder.role || 'Founder'})${focusAreas.length ? ` — focus: ${focusAreas.join(', ')}` : ''}`
    );
  }
  if (topSkills.length > 0) {
    groundedFacts.push(`Candidate skills cited: ${topSkills.join(', ')}`);
  }
  if (featuredProject && featuredProject.title) {
    const projSummary = featuredProject.summary ? ` (${truncateClause(featuredProject.summary, 14)})` : '';
    groundedFacts.push(`Candidate project cited: ${featuredProject.title}${projSummary}`);
  }
  if (educationLine) {
    groundedFacts.push(`Candidate education cited: ${educationLine}`);
  }
  if (Array.isArray(match.reasons) && match.reasons.length > 0) {
    groundedFacts.push(`Match rationale: ${match.reasons[0]}`);
  }

  return {
    startupName,
    founderName,
    founderFirst,
    category,
    stage,
    startupSummary,
    sourceUrl,
    websiteUrl,
    topSkills,
    featuredProject,
    educationLine,
    roleHint,
    focusAreas,
    senderName,
    senderHeadline,
    matchReasons: Array.isArray(match.reasons) ? match.reasons : [],
    groundedFacts,
  };
}

function buildProjectClause(featuredProject, topSkills) {
  if (featuredProject && featuredProject.title) {
    const summaryPart = featuredProject.summary
      ? ` — ${truncateClause(featuredProject.summary, 13)}`
      : '';
    const stackPart =
      topSkills.length > 0 ? ` using ${topSkills.slice(0, 3).join(', ')}` : '';
    return `Recently, I built ${featuredProject.title}${summaryPart}${stackPart}.`;
  }
  if (topSkills.length > 0) {
    return `My hands-on stack centers on ${topSkills.join(', ')}.`;
  }
  return 'I have been building full-stack software projects and would love to contribute directly.';
}

function enforceWordCap(body, maxWords = 145) {
  const words = body.trim().split(/\s+/).filter(Boolean);
  if (words.length <= maxWords) return body.trim();
  const paragraphs = body.trim().split(/\n\n+/);
  if (paragraphs.length > 2) {
    // Trim middle detail sentence cleanly before cutting words
    const trimmedMiddle = truncateClause(paragraphs[1], Math.max(12, maxWords - countWords(paragraphs[0]) - countWords(paragraphs[paragraphs.length - 1]) - 15));
    const rebuilt = [paragraphs[0], `${trimmedMiddle}.`, ...paragraphs.slice(2)].join('\n\n');
    if (countWords(rebuilt) <= maxWords) return rebuilt;
  }
  return `${words.slice(0, maxWords - 1).join(' ').replace(/[.,;]+$/, '')}.`;
}

function composeDeterministicEmail(ctx, tone) {
  const {
    startupName,
    founderFirst,
    category,
    startupSummary,
    topSkills,
    featuredProject,
    educationLine,
    roleHint,
    focusAreas,
    senderName,
    senderHeadline,
  } = ctx;

  const projectSentence = buildProjectClause(featuredProject, topSkills);
  let subject = '';
  let paragraphs = [];

  if (tone === 'internship') {
    subject = `${roleHint} inquiry — ${startupName}`;
    const introParts = [senderHeadline || educationLine].filter(Boolean);
    const introClause = introParts.length > 0 ? ` (${introParts.join(', ')})` : '';
    const focusClause = startupSummary
      ? `I have been following ${startupName}'s work as it ${startupSummary.charAt(0).toLowerCase()}${startupSummary.slice(1)}.`
      : `I have been following ${startupName}'s work in ${category || 'technology'}.`;

    paragraphs = [
      `Hi ${founderFirst},`,
      `I'm ${senderName}${introClause}, reaching out regarding ${roleHint} opportunities at ${startupName}. ${focusClause}`,
      `${projectSentence} ${topSkills.length > 0 ? `Given your focus on ${focusAreas.join(' and ') || category}, I'd be excited to bring my experience with ${topSkills.slice(0, 3).join(', ')} to the team.` : ''}`.trim(),
      `Would you be open to sharing if you're considering ${roleHint.toLowerCase()} candidates or connecting for a brief 10-minute chat?`,
      `Best,\n${senderName}`,
    ];
  } else if (tone === 'product_note') {
    const topic = focusAreas[0] || (startupSummary ? category : 'product');
    subject = `Quick note on ${startupName}'s ${topic} direction`;
    const observation = startupSummary
      ? `What stood out to me about ${startupName} is how it ${startupSummary.charAt(0).toLowerCase()}${startupSummary.slice(1)}.`
      : `What stood out to me about ${startupName} is your focus on ${focusAreas.join(' and ') || category}.`;

    paragraphs = [
      `Hi ${founderFirst},`,
      `${observation} Solving that cleanly in ${category || 'this space'} requires tight execution across both product and reliability.`,
      `${projectSentence} Seeing the overlap with ${startupName}'s stack${topSkills.length ? ` (${topSkills.slice(0, 3).join(', ')})` : ''}, I wanted to share a quick hello.`,
      `No ask for a long call — happy to send over my notes or project link if useful.`,
      `Best,\n${senderName}`,
    ];
  } else {
    // Default "builder" pitch
    subject = featuredProject && featuredProject.title
      ? `${startupName}: ${featuredProject.title} & ${roleHint}`
      : `${roleHint} at ${startupName} — ${senderName}`;

    const hook = startupSummary
      ? `I've been following ${startupName} and how your team ${startupSummary.charAt(0).toLowerCase()}${startupSummary.slice(1)}.`
      : `I've been following ${startupName}'s work in ${category || 'tech'}${focusAreas.length ? `, especially around ${focusAreas.join(' and ')}` : ''}.`;

    const bgParts = [senderHeadline, educationLine].filter(Boolean);
    const bgLine = bgParts.length > 0 ? `I'm ${senderName} (${bgParts.join(' · ')}). ` : `I'm ${senderName}. `;

    paragraphs = [
      `Hi ${founderFirst},`,
      `${bgLine}${hook}`,
      `${projectSentence} My work aligns closely with ${startupName}'s ${roleHint.toLowerCase()} needs.`,
      `If you're open to it, I'd appreciate 10–15 minutes to share how I could contribute to ${startupName}'s roadmap.`,
      `Best,\n${senderName}`,
    ];
  }

  const body = enforceWordCap(paragraphs.join('\n\n'), 145);
  return {
    subject: subject.trim(),
    body,
    wordCount: countWords(body),
    generatorMode: 'deterministic',
  };
}

async function tryOllamaCompose(ctx, tone) {
  if (String(process.env.USE_OLLAMA || '').toLowerCase() !== 'true') {
    return null;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 5000);
  const model = process.env.OLLAMA_MODEL || 'llama3.2';

  const prompt = [
    `Write a short, natural, non-spammy cold email (<140 words) in "${tone}" tone.`,
    `STRICT RULE: Use ONLY the facts below. Do NOT invent any company, metric, funding amount, or experience not listed.`,
    `Facts:`,
    ...ctx.groundedFacts.map((f) => `- ${f}`),
    `Sender name: ${ctx.senderName}`,
    `Recipient first name: ${ctx.founderFirst}`,
    `Return strict JSON with keys "subject" and "body" only.`,
  ].join('\n');

  try {
    const response = await fetch('http://localhost:11434/api/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model,
        prompt,
        stream: false,
        format: 'json',
      }),
      signal: controller.signal,
    });

    if (!response.ok) return null;
    const data = await response.json();
    if (!data || !data.response) return null;

    const parsed = JSON.parse(data.response);
    const subject = String(parsed.subject || '').trim();
    const body = String(parsed.body || '').trim();
    const wc = countWords(body);

    if (!subject || !body || wc < 20 || wc >= 150) {
      return null;
    }

    return {
      subject,
      body,
      wordCount: wc,
      generatorMode: 'ollama',
    };
  } catch (err) {
    return null;
  } finally {
    clearTimeout(timeout);
  }
}

/**
 * Generates a fact-grounded personalized cold email (<150 words) for a founder + startup match.
 * Uses local Ollama only when USE_OLLAMA === "true", falling back cleanly to the deterministic composer.
 * @param {{ profile: object, founder: object, startup: object, match: object, tone?: string }} input
 * @returns {Promise<{ subject: string, body: string, tone: string, groundedFacts: string[], wordCount: number, generatorMode: string }>}
 */
async function generatePersonalisedEmail({
  profile = {},
  founder = {},
  startup = {},
  match = {},
  tone = 'builder',
} = {}) {
  const normalizedTone = String(tone || 'builder').trim().toLowerCase();
  if (!VALID_TONES.includes(normalizedTone)) {
    const err = new Error(`Invalid tone "${tone}". Supported tones: ${VALID_TONES.join(', ')}.`);
    err.statusCode = 400;
    throw err;
  }

  const ctx = collectGroundedContext({ profile, founder, startup, match });
  const ollamaResult = await tryOllamaCompose(ctx, normalizedTone);
  const generated = ollamaResult || composeDeterministicEmail(ctx, normalizedTone);

  return {
    subject: generated.subject,
    body: generated.body,
    tone: normalizedTone,
    groundedFacts: ctx.groundedFacts,
    wordCount: generated.wordCount,
    generatorMode: generated.generatorMode,
  };
}

module.exports = {
  generatePersonalisedEmail,
  VALID_TONES,
};

