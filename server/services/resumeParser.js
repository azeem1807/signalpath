const path = require('path');
const pdfParse = require('pdf-parse');
const {
  getActiveProfile,
  saveActiveProfile,
  normalizeStringArray,
  normalizeEducation,
} = require('./dataStore');

const KNOWN_SKILLS = [
  'JavaScript',
  'TypeScript',
  'Python',
  'Go',
  'Golang',
  'Rust',
  'Java',
  'C++',
  'C#',
  'C',
  'Ruby',
  'PHP',
  'Kotlin',
  'Swift',
  'Haskell',
  'PureScript',
  'SQL',
  'React',
  'React Native',
  'Next.js',
  'Vue.js',
  'Angular',
  'Node.js',
  'Express',
  'Django',
  'FastAPI',
  'Flask',
  'Spring Boot',
  'GraphQL',
  'REST APIs',
  'gRPC',
  'WebSockets',
  'PostgreSQL',
  'MySQL',
  'MongoDB',
  'Redis',
  'ClickHouse',
  'Kafka',
  'RabbitMQ',
  'Docker',
  'Kubernetes',
  'AWS',
  'GCP',
  'Azure',
  'Terraform',
  'Linux',
  'Git',
  'CI/CD',
  'PyTorch',
  'TensorFlow',
  'Scikit-learn',
  'Machine Learning',
  'Deep Learning',
  'NLP',
  'LLM Inference',
  'LLMs',
  'RAG',
  'LangChain',
  'AI Agents',
  'Speech AI',
  'Voice AI',
  'Data Science',
  'Data Engineering',
  'Spark',
  'Microservices',
  'Distributed Systems',
  'OAuth',
  'Playwright',
  'Selenium',
  'Tailwind CSS',
  'HTML',
  'CSS',
  'Embedded C',
  'BLE',
  'System Design',
  'Product Management',
  'Figma',
];

const SKILL_ALIASES = {
  js: 'JavaScript',
  ts: 'TypeScript',
  reactjs: 'React',
  'react.js': 'React',
  nextjs: 'Next.js',
  vuejs: 'Vue.js',
  nodejs: 'Node.js',
  'node js': 'Node.js',
  expressjs: 'Express',
  postgres: 'PostgreSQL',
  mongo: 'MongoDB',
  k8s: 'Kubernetes',
  golang: 'Go',
  'rest api': 'REST APIs',
  restful: 'REST APIs',
  ml: 'Machine Learning',
  ai: 'LLMs',
  'generative ai': 'LLMs',
  genai: 'LLMs',
};

const INTEREST_KEYWORDS = [
  { label: 'AI/DevTools', patterns: [/\bai\b/i, /\bllm/i, /\bagent/i, /\bdevtools?\b/i, /\bdeveloper tools?\b/i, /\bmachine learning\b/i, /\bgraphql\b/i, /\bapi\b/i] },
  { label: 'B2B SaaS', patterns: [/\bsaas\b/i, /\bb2b\b/i, /\bcompliance\b/i, /\bworkflow/i, /\bbilling\b/i, /\btesting\b/i, /\bautomation\b/i] },
  { label: 'Fintech/Infra', patterns: [/\bfintech\b/i, /\bpayment/i, /\bupi\b/i, /\bbanking\b/i, /\btrading\b/i, /\bbroking\b/i, /\bfraud\b/i] },
  { label: 'HealthTech & Wearables', patterns: [/\bhealthtech\b/i, /\bhealth\b/i, /\bwearable/i, /\bbiomarker/i, /\bfitness\b/i, /\bble\b/i] },
  { label: 'EdTech', patterns: [/\bedtech\b/i, /\beducation\b/i, /\blearning\b/i, /\btutoring\b/i] },
  { label: 'Quick Commerce & Logistics', patterns: [/\bquick commerce\b/i, /\blogistics\b/i, /\bsupply chain\b/i, /\bdelivery\b/i, /\be-?commerce\b/i] },
  { label: 'Open Source', patterns: [/\bopen[- ]source\b/i, /\boss\b/i, /\bgithub\b/i] },
  { label: 'Distributed Systems', patterns: [/\bdistributed systems?\b/i, /\bhigh[- ]throughput\b/i, /\bkafka\b/i, /\bkubernetes\b/i, /\bmicroservices?\b/i] },
];

const ROLE_PATTERNS = [
  { role: 'Full-Stack Engineer', patterns: [/full[- ]?stack/i] },
  { role: 'Backend Engineer', patterns: [/back[- ]?end/i, /server[- ]?side/i, /api engineer/i] },
  { role: 'Frontend Engineer', patterns: [/front[- ]?end/i, /\bui engineer\b/i] },
  { role: 'ML Engineer', patterns: [/\bml engineer\b/i, /machine learning engineer/i, /\bai\/ml\b/i] },
  { role: 'AI Engineer', patterns: [/\bai engineer\b/i, /\bllm engineer\b/i, /\bgenerative ai\b/i] },
  { role: 'Platform Engineer', patterns: [/platform engineer/i, /infrastructure engineer/i] },
  { role: 'DevOps Engineer', patterns: [/devops/i, /\bsre\b/i, /site reliability/i] },
  { role: 'Data Engineer', patterns: [/data engineer/i, /etl/i] },
  { role: 'Data Scientist', patterns: [/data scien/i] },
  { role: 'Mobile Engineer', patterns: [/mobile engineer/i, /android/i, /\bios\b/i, /react native/i, /flutter/i] },
  { role: 'Systems Engineer', patterns: [/systems engineer/i, /distributed systems/i] },
  { role: 'Security Engineer', patterns: [/security engineer/i, /infosec/i, /appsec/i] },
  { role: 'Product Engineer', patterns: [/product engineer/i] },
  { role: 'Founding Engineer', patterns: [/founding engineer/i, /early[- ]stage startup/i] },
  { role: 'Product Manager', patterns: [/product manager/i, /\bapm\b/i] },
  { role: 'Developer Advocate', patterns: [/developer advocate/i, /devrel/i, /developer relations/i] },
  { role: 'SDET', patterns: [/\bsdet\b/i, /qa engineer/i, /test automation/i] },
];

const SECTION_HEADER_REGEX =
  /^(education|academics|academic background|skills|technical skills|core competencies|tech stack|technologies|projects|key projects|personal projects|selected projects|experience|work experience|professional experience|internships|interests|areas of interest|hobbies|target roles|career objective|objective|summary|profile|about me|achievements|certifications)\s*:?$/i;

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function normalizeText(text) {
  return String(text || '')
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .replace(/\t/g, ' ')
    .replace(/[ \u00A0]+/g, ' ')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

/**
 * Extracts plain text from an uploaded PDF/TXT buffer or pasted rawText.
 * @param {{ file?: { buffer: Buffer, originalname?: string, mimetype?: string }, rawText?: string }} input
 * @returns {Promise<{ text: string, sourceType: string, filename: string }>}
 */
async function extractTextFromInput({ file, rawText } = {}) {
  if (file && file.buffer) {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const mime = String(file.mimetype || '').toLowerCase();

    if (ext === '.pdf' || mime === 'application/pdf') {
      // Pass a clean Uint8Array copy (byteOffset = 0, non-Buffer) so pdf-parse/pdf.js
      // never reads from Node's shared Buffer slab pool on small PDFs.
      const pdfBytes = new Uint8Array(file.buffer);
      let parsed;
      try {
        parsed = await pdfParse(pdfBytes);
      } catch (pdfErr) {
        const err = new Error(`Unable to parse uploaded PDF: ${pdfErr.message}`);
        err.statusCode = 400;
        throw err;
      }
      const text = normalizeText(parsed.text || '');
      if (!text) {
        const err = new Error('Could not extract readable text from the uploaded PDF.');
        err.statusCode = 400;
        throw err;
      }
      return {
        text,
        sourceType: 'pdf',
        filename: file.originalname || 'resume.pdf',
      };
    }

    if (ext === '.txt' || ext === '.md' || mime.startsWith('text/')) {
      const text = normalizeText(file.buffer.toString('utf8'));
      if (!text) {
        const err = new Error('The uploaded text file is empty.');
        err.statusCode = 400;
        throw err;
      }
      return {
        text,
        sourceType: 'txt',
        filename: file.originalname || 'resume.txt',
      };
    }

    const err = new Error('Unsupported file type. Please upload a .pdf or .txt file.');
    err.statusCode = 400;
    throw err;
  }

  const text = normalizeText(rawText || '');
  if (!text) {
    const err = new Error('Please upload a .pdf/.txt resume file or provide rawText.');
    err.statusCode = 400;
    throw err;
  }

  return {
    text,
    sourceType: 'rawText',
    filename: 'pasted-resume.txt',
  };
}

function splitIntoSections(lines) {
  const sections = { header: [] };
  let current = 'header';

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const cleanHeader = trimmed.replace(/[:\-–—]+$/, '').trim();
    if (SECTION_HEADER_REGEX.test(cleanHeader)) {
      current = cleanHeader.toLowerCase();
      if (!sections[current]) sections[current] = [];
      continue;
    }

    // Inline section header like "Skills: Python, TypeScript, React"
    const inlineMatch = trimmed.match(
      /^(education|skills|technical skills|tech stack|projects|interests|areas of interest|target roles|objective|summary)\s*:\s*(.+)$/i
    );
    if (inlineMatch) {
      current = inlineMatch[1].toLowerCase();
      if (!sections[current]) sections[current] = [];
      sections[current].push(inlineMatch[2].trim());
      continue;
    }

    sections[current].push(trimmed);
  }

  return sections;
}

function getSectionLines(sections, keys) {
  const out = [];
  for (const [sectionName, lines] of Object.entries(sections)) {
    if (keys.some((k) => sectionName.includes(k))) {
      out.push(...lines);
    }
  }
  return out;
}

function toTitleCaseIfAllCaps(str) {
  if (str === str.toUpperCase() && /[A-Z]/.test(str)) {
    return str
      .toLowerCase()
      .split(/\s+/)
      .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
      .join(' ');
  }
  return str;
}

function extractName(lines) {
  const topLines = lines.slice(0, 6);
  for (const rawLine of topLines) {
    const line = rawLine.replace(/^name\s*:\s*/i, '').trim();
    if (!line) continue;
    if (/@|http|www\.|\+?\d{7,}|resume|curriculum vitae|linkedin|github/i.test(line)) continue;
    if (SECTION_HEADER_REGEX.test(line)) continue;

    // Strip trailing separators like "Aarav Sharma | Full-Stack Engineer"
    const candidate = line.split(/[|•·]/)[0].trim();
    const words = candidate.split(/\s+/);
    if (
      words.length >= 2 &&
      words.length <= 4 &&
      candidate.length <= 45 &&
      /^[A-Za-z][A-Za-z.\-'\s]+$/.test(candidate)
    ) {
      return toTitleCaseIfAllCaps(candidate);
    }
  }
  return '';
}

function extractHeadline(lines, sections, name) {
  const topLines = lines.slice(0, 7);
  for (const rawLine of topLines) {
    const line = rawLine.trim();
    if (!line) continue;
    if (name && line.toLowerCase().startsWith(name.toLowerCase())) {
      const parts = line.split(/[|•·-]/).map((p) => p.trim()).filter(Boolean);
      if (parts.length > 1) return parts.slice(1).join(' | ');
      continue;
    }
    if (/^(@|http|www\.|mailto:|\+?\d[\d\s\-()]{6,})/i.test(line)) continue;
    if (SECTION_HEADER_REGEX.test(line)) continue;
    if (/@/.test(line) && !/engineer|developer|student|founder|designer|scientist|manager|intern/i.test(line)) {
      continue;
    }
    if (
      /engineer|developer|student|graduate|intern|architect|scientist|manager|builder|specialist|b\.?tech|iit|nit|iiit/i.test(
        line
      ) &&
      line.length <= 120
    ) {
      return line;
    }
  }

  const summaryLines = getSectionLines(sections, ['summary', 'profile', 'about me', 'objective']);
  if (summaryLines.length > 0) {
    return summaryLines[0].slice(0, 140);
  }
  return '';
}

function extractEducation(lines, sections) {
  const eduLines = getSectionLines(sections, ['education', 'academics', 'academic background']);
  const degreePattern =
    /\b(b\.?\s?tech|m\.?\s?tech|b\.?\s?e\.?|m\.?\s?e\.?|b\.?\s?sc|m\.?\s?sc|bca|mca|mba|ph\.?\s?d|bachelor|master|iit|nit|iiit|bits|university|institute of technology|college|cgpa|gpa)\b/i;

  const candidates = eduLines.length > 0 ? eduLines : lines.filter((l) => degreePattern.test(l));
  const rawLines = [];
  const seen = new Set();

  for (const line of candidates) {
    const clean = line.replace(/^[-•*]\s*/, '').trim();
    if (!clean || clean.length < 4) continue;
    if (eduLines.length === 0 && !degreePattern.test(clean)) continue;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      rawLines.push(clean);
    }
    if (rawLines.length >= 4) break;
  }

  return normalizeEducation(rawLines);
}

function matchKnownSkillsInText(text) {
  const found = [];
  const seen = new Set();

  const addSkill = (canonical) => {
    const key = canonical.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      found.push(canonical);
    }
  };

  for (const skill of KNOWN_SKILLS) {
    const escaped = escapeRegex(skill);
    // Avoid matching single-letter "C" randomly inside words; require strict boundaries
    const regex =
      skill === 'C'
        ? /(?:^|[\s,;|/()])C(?=$|[\s,;|/()])/
        : new RegExp(`(?:^|[\\s,;|/()])${escaped}(?=$|[\\s,;|/().])`, 'i');
    if (regex.test(text)) {
      addSkill(skill);
    }
  }

  for (const [alias, canonical] of Object.entries(SKILL_ALIASES)) {
    const escaped = escapeRegex(alias);
    const regex = new RegExp(`(?:^|[\\s,;|/()])${escaped}(?=$|[\\s,;|/().])`, 'i');
    if (regex.test(text)) {
      addSkill(canonical);
    }
  }

  return found;
}

function extractSkills(fullText, sections) {
  const found = matchKnownSkillsInText(fullText);
  const seen = new Set(found.map((s) => s.toLowerCase()));

  const skillSectionLines = getSectionLines(sections, ['skills', 'technical skills', 'tech stack', 'technologies', 'core competencies']);
  for (const line of skillSectionLines) {
    const stripped = line.replace(/^[A-Za-z\s/&]+:\s*/, '');
    const tokens = stripped.split(/[,|•·/]+/).map((t) => t.trim());
    for (const token of tokens) {
      if (!token || token.length < 2 || token.length > 35) continue;
      if (/^(and|or|including|tools|languages|frameworks|databases)$/i.test(token)) continue;
      const key = token.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        found.push(token);
      }
    }
  }

  return found;
}

function extractProjects(sections) {
  const projectLines = getSectionLines(sections, ['projects', 'key projects', 'personal projects', 'selected projects']);
  const sourceLines =
    projectLines.length > 0
      ? projectLines
      : getSectionLines(sections, ['experience', 'work experience', 'internships']);

  if (sourceLines.length === 0) return [];

  const projects = [];
  let current = null;

  const flushCurrent = () => {
    if (!current) return;
    const combined = `${current.title} ${current.summary}`.trim();
    const urlMatch = combined.match(/https?:\/\/[^\s)]+/i);
    current.url = urlMatch ? urlMatch[0] : '';
    current.techStack = matchKnownSkillsInText(combined);
    projects.push(current);
    current = null;
  };

  for (const rawLine of sourceLines) {
    const line = rawLine.trim();
    if (!line) continue;

    const isBullet = /^[-•*]\s+/.test(line);
    const clean = line.replace(/^[-•*]\s+/, '').trim();

    // Title-style separator: "Project Name — summary" or "Project Name | React, Node.js"
    const titledMatch = clean.match(/^([^:—–|]{3,70})\s*(?::|—|–|\|)\s*(.+)$/);

    if (!isBullet && titledMatch && !/^https?$/i.test(titledMatch[1].trim())) {
      flushCurrent();
      current = {
        title: titledMatch[1].trim(),
        summary: titledMatch[2].trim(),
        techStack: [],
        url: '',
      };
      continue;
    }

    if (!isBullet && clean.length <= 75 && (!current || current.summary.length > 0)) {
      flushCurrent();
      current = {
        title: clean,
        summary: '',
        techStack: [],
        url: '',
      };
      continue;
    }

    if (isBullet && !current) {
      if (titledMatch) {
        current = {
          title: titledMatch[1].trim(),
          summary: titledMatch[2].trim(),
          techStack: [],
          url: '',
        };
      } else {
        current = {
          title: clean.split(/[.!?]/)[0].slice(0, 65).trim(),
          summary: clean,
          techStack: [],
          url: '',
        };
      }
      continue;
    }

    if (current) {
      current.summary = current.summary ? `${current.summary} ${clean}` : clean;
    }
  }

  flushCurrent();
  return projects.slice(0, 6);
}

function extractInterests(fullText, sections) {
  const interests = [];
  const seen = new Set();

  const addInterest = (val) => {
    const clean = String(val || '').trim();
    if (!clean) return;
    const key = clean.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      interests.push(clean);
    }
  };

  const interestLines = getSectionLines(sections, ['interests', 'areas of interest']);
  for (const line of interestLines) {
    for (const token of line.replace(/^[-•*]\s*/, '').split(/[,;|•]+/)) {
      const trimmed = token.trim();
      if (trimmed && trimmed.length <= 45) addInterest(trimmed);
    }
  }

  for (const entry of INTEREST_KEYWORDS) {
    if (entry.patterns.some((rx) => rx.test(fullText))) {
      addInterest(entry.label);
    }
  }

  return interests.slice(0, 8);
}

function extractTargetRoles(fullText, headline, skills, sections) {
  const roles = [];
  const seen = new Set();

  const addRole = (role) => {
    const key = role.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      roles.push(role);
    }
  };

  const explicitLines = getSectionLines(sections, ['target roles', 'objective', 'career objective']);
  const searchCorpus = `${headline}\n${explicitLines.join('\n')}\n${fullText}`;

  for (const item of ROLE_PATTERNS) {
    if (item.patterns.some((rx) => rx.test(searchCorpus))) {
      addRole(item.role);
    }
  }

  // Deterministic fallback inference from extracted skill clusters when no explicit role wording exists
  if (roles.length === 0 && skills.length > 0) {
    const skillSet = new Set(skills.map((s) => s.toLowerCase()));
    const hasFrontend = ['react', 'next.js', 'vue.js', 'angular', 'tailwind css', 'html', 'css'].some((s) =>
      skillSet.has(s)
    );
    const hasBackend = ['node.js', 'express', 'python', 'go', 'java', 'rust', 'postgresql', 'mongodb', 'graphql', 'rest apis'].some(
      (s) => skillSet.has(s)
    );
    const hasML = ['pytorch', 'tensorflow', 'machine learning', 'llms', 'llm inference', 'rag', 'nlp', 'data science'].some((s) =>
      skillSet.has(s)
    );
    const hasMobile = ['react native', 'kotlin', 'swift'].some((s) => skillSet.has(s));

    if (hasFrontend && hasBackend) addRole('Full-Stack Engineer');
    else if (hasBackend) addRole('Backend Engineer');
    else if (hasFrontend) addRole('Frontend Engineer');

    if (hasML) addRole('ML Engineer');
    if (hasMobile) addRole('Mobile Engineer');
  }

  return roles.slice(0, 6);
}

/**
 * Deterministically parses structured candidate fields from plain resume text.
 * @param {string} rawText
 * @returns {object}
 */
function parseResumeText(rawText) {
  const text = normalizeText(rawText);
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  const sections = splitIntoSections(lines);
  const name = extractName(lines);
  const headline = extractHeadline(lines, sections, name);
  const education = extractEducation(lines, sections);
  const skills = extractSkills(text, sections);
  const projects = extractProjects(sections);
  const interests = extractInterests(text, sections);
  const targetRoles = extractTargetRoles(text, headline, skills, sections);

  return {
    name,
    headline,
    education,
    skills,
    projects,
    interests,
    targetRoles,
    textLength: text.length,
  };
}

function mergeProjects(existing = [], extracted = []) {
  const byTitle = new Map();
  for (const item of existing) {
    if (!item || !item.title) continue;
    byTitle.set(item.title.toLowerCase(), item);
  }
  for (const item of extracted) {
    if (!item || !item.title) continue;
    const key = item.title.toLowerCase();
    if (!byTitle.has(key)) {
      byTitle.set(key, item);
    } else {
      const prev = byTitle.get(key);
      byTitle.set(key, {
        ...prev,
        summary: prev.summary || item.summary,
        techStack: normalizeStringArray([...(prev.techStack || []), ...(item.techStack || [])]),
        url: prev.url || item.url,
      });
    }
  }
  return Array.from(byTitle.values());
}

/**
 * Extracts text from a file or rawText, parses structured fields, and persists/merges
 * into the active user profile via db.js (MongoDB or localDb.json).
 * @param {{ file?: object, rawText?: string, replace?: boolean }} input
 * @returns {Promise<{ extracted: object, profile: object, storageMode: string }>}
 */
async function parseAndSaveResume({ file, rawText, replace = false } = {}) {
  const { text, sourceType, filename } = await extractTextFromInput({ file, rawText });
  const extracted = parseResumeText(text);
  const { profile: current } = await getActiveProfile();

  const mergedFields = replace
    ? {
        name: extracted.name || current.name || '',
        headline: extracted.headline || '',
        education: extracted.education,
        skills: extracted.skills,
        projects: extracted.projects,
        interests: extracted.interests,
        targetRoles: extracted.targetRoles,
        resumeText: text,
        resumeFilename: filename,
      }
    : {
        name: extracted.name || current.name || '',
        headline: extracted.headline || current.headline || '',
        education: normalizeEducation([...(current.education || []), ...extracted.education]),
        skills: normalizeStringArray([...(current.skills || []), ...extracted.skills]),
        projects: mergeProjects(current.projects || [], extracted.projects),
        interests: normalizeStringArray([...(current.interests || []), ...extracted.interests]),
        targetRoles: normalizeStringArray([...(current.targetRoles || []), ...extracted.targetRoles]),
        resumeText: text,
        resumeFilename: filename,
      };

  const { profile, storageMode } = await saveActiveProfile(mergedFields);

  return {
    extracted: {
      ...extracted,
      sourceType,
      filename,
    },
    profile,
    storageMode,
  };
}

module.exports = {
  extractTextFromInput,
  parseResumeText,
  parseAndSaveResume,
  matchKnownSkillsInText,
};
