const { normalizeStringArray, formatEducationEntry } = require('./dataStore');

const TERM_SYNONYMS = {
  js: 'javascript',
  ts: 'typescript',
  'react.js': 'react',
  reactjs: 'react',
  'next.js': 'nextjs',
  'vue.js': 'vue',
  vuejs: 'vue',
  'node.js': 'nodejs',
  'node js': 'nodejs',
  postgres: 'postgresql',
  mongo: 'mongodb',
  k8s: 'kubernetes',
  golang: 'go',
  apis: 'rest apis',
  'rest api': 'rest apis',
  restful: 'rest apis',
  llms: 'llm',
  'llm inference': 'llm',
  'generative ai': 'llm',
  genai: 'llm',
  ml: 'machine learning',
  'voice ai': 'speech ai',
  'ai agents': 'agents',
};

const RELATED_SKILL_GROUPS = [
  ['javascript', 'typescript', 'nodejs', 'react', 'nextjs', 'vue', 'express'],
  ['python', 'pytorch', 'tensorflow', 'machine learning', 'llm', 'rag', 'nlp', 'data science', 'speech ai'],
  ['go', 'rust', 'java', 'microservices', 'distributed systems', 'grpc', 'kafka'],
  ['postgresql', 'mysql', 'sql', 'clickhouse', 'mongodb', 'redis'],
  ['docker', 'kubernetes', 'aws', 'gcp', 'azure', 'linux', 'ci/cd', 'terraform'],
  ['graphql', 'rest apis', 'oauth', 'websockets'],
  ['react native', 'kotlin', 'swift', 'mobile'],
  ['playwright', 'selenium', 'testing'],
];

const STOP_WORDS = new Set([
  'the', 'and', 'for', 'with', 'that', 'this', 'from', 'into', 'your', 'our', 'are', 'was',
  'were', 'been', 'have', 'has', 'had', 'will', 'can', 'use', 'using', 'used', 'built',
  'build', 'building', 'platform', 'system', 'systems', 'app', 'application', 'applications',
  'india', 'indian', 'team', 'teams', 'data', 'scale', 'high', 'based', 'across', 'over',
  'more', 'than', 'global', 'enterprise', 'software', 'services', 'solutions', 'tools',
]);

function normalizeTerm(term) {
  const lower = String(term || '').trim().toLowerCase();
  return TERM_SYNONYMS[lower] || lower;
}

function tokenizeText(text) {
  return String(text || '')
    .toLowerCase()
    .replace(/[^a-z0-9+.#/\s-]/g, ' ')
    .split(/[\s,/]+/)
    .map((t) => t.trim())
    .filter((t) => t.length >= 2 && !STOP_WORDS.has(t));
}

function getSkillGroupNeighbors(normSkill) {
  const neighbors = new Set();
  for (const group of RELATED_SKILL_GROUPS) {
    if (group.includes(normSkill)) {
      for (const item of group) {
        if (item !== normSkill) neighbors.add(item);
      }
    }
  }
  return neighbors;
}

function computeSkillsScore(profile, startup, founder) {
  const projectTech = (profile.projects || []).flatMap((p) => p.techStack || []);
  const userSkillsRaw = normalizeStringArray([...(profile.skills || []), ...projectTech]);
  const userNormMap = new Map();
  for (const raw of userSkillsRaw) {
    userNormMap.set(normalizeTerm(raw), raw);
  }

  const startupStackRaw = normalizeStringArray(startup.techStack || []);
  const secondaryRaw = normalizeStringArray([
    ...(startup.tags || []),
    ...(founder.focusAreas || []),
  ]);

  const directMatched = [];
  const adjacentMatched = [];
  const seen = new Set();

  for (const target of startupStackRaw) {
    const normTarget = normalizeTerm(target);
    if (userNormMap.has(normTarget)) {
      if (!seen.has(normTarget)) {
        seen.add(normTarget);
        directMatched.push(userNormMap.get(normTarget));
      }
    } else {
      const neighbors = getSkillGroupNeighbors(normTarget);
      for (const [userNorm, userOriginal] of userNormMap.entries()) {
        if (neighbors.has(userNorm) && !seen.has(`adj:${userOriginal.toLowerCase()}`)) {
          seen.add(`adj:${userOriginal.toLowerCase()}`);
          adjacentMatched.push(userOriginal);
          break;
        }
      }
    }
  }

  for (const extra of secondaryRaw) {
    const normExtra = normalizeTerm(extra);
    if (userNormMap.has(normExtra) && !seen.has(normExtra)) {
      seen.add(normExtra);
      directMatched.push(userNormMap.get(normExtra));
    }
  }

  if (userSkillsRaw.length === 0) {
    return { score: 0, max: 35, matched: [], adjacent: [], userSkillsRaw, startupStackRaw };
  }

  const denominator = Math.max(Math.min(startupStackRaw.length, 5), 3);
  const directPts = Math.min(30, (directMatched.length / denominator) * 30);
  const adjacentPts = Math.min(5, adjacentMatched.length * 1.5);
  const score = Math.min(35, Math.round(directPts + adjacentPts));

  return {
    score,
    max: 35,
    matched: directMatched,
    adjacent: adjacentMatched,
    userSkillsRaw,
    startupStackRaw,
  };
}

function computeProjectsAndDomainScore(profile, startup, founder) {
  const projects = Array.isArray(profile.projects) ? profile.projects : [];
  const candidateTextParts = [
    profile.headline || '',
    profile.bio || '',
    profile.resumeText || '',
    ...projects.map((p) => `${p.title || ''} ${p.summary || ''} ${(p.techStack || []).join(' ')}`),
  ];
  const candidateTokens = new Set(tokenizeText(candidateTextParts.join(' ')));

  const targetPhrases = normalizeStringArray([
    startup.category || '',
    ...(startup.tags || []),
    ...(founder.focusAreas || []),
  ]);

  const startupCorpus = [
    startup.category || '',
    startup.description || '',
    startup.productSummary || '',
    ...(startup.hiringSignals || []),
    ...(startup.tags || []),
    founder.bio || '',
    founder.notableBackground || '',
    ...(founder.focusAreas || []),
  ].join(' ');

  const startupTokens = new Set(tokenizeText(startupCorpus));
  const matchedDomainTerms = [];
  const seen = new Set();

  // Phrase-level matches (e.g. "API", "GraphQL", "Fintech", "Payments", "Compliance")
  const candidateJoined = candidateTextParts.join(' ').toLowerCase();
  for (const phrase of targetPhrases) {
    const phraseTokens = tokenizeText(phrase);
    if (
      candidateJoined.includes(phrase.toLowerCase()) ||
      (phraseTokens.length > 0 && phraseTokens.every((t) => candidateTokens.has(t)))
    ) {
      const key = phrase.toLowerCase();
      if (!seen.has(key)) {
        seen.add(key);
        matchedDomainTerms.push(phrase);
      }
    }
  }

  // Token-level domain overlap
  for (const token of startupTokens) {
    if (candidateTokens.has(token) && !seen.has(token)) {
      seen.add(token);
      matchedDomainTerms.push(token);
    }
  }

  // Identify specific projects that align with startup keywords
  const alignedProjects = [];
  for (const proj of projects) {
    const projTokens = tokenizeText(
      `${proj.title || ''} ${proj.summary || ''} ${(proj.techStack || []).join(' ')}`
    );
    const startupSkillSet = new Set((startup.techStack || []).map((s) => normalizeTerm(s)));
    const hasOverlap = projTokens.some(
      (t) => startupTokens.has(t) || startupSkillSet.has(normalizeTerm(t))
    );
    if (hasOverlap && proj.title) {
      alignedProjects.push(proj.title);
    }
  }

  if (candidateTokens.size === 0) {
    return { score: 0, max: 25, matched: [], alignedProjects: [] };
  }

  const termPts = Math.min(18, matchedDomainTerms.length * 3);
  const projectBonus = projects.length > 0 ? Math.min(7, alignedProjects.length * 4 + 1) : 0;
  const score = Math.min(25, Math.round(termPts + projectBonus));

  return {
    score,
    max: 25,
    matched: matchedDomainTerms.slice(0, 8),
    alignedProjects: alignedProjects.slice(0, 4),
  };
}

function computeInterestsAndRolesScore(profile, startup, founder) {
  const userRoles = normalizeStringArray(profile.targetRoles || []);
  const userInterests = normalizeStringArray([
    ...(profile.interests || []),
    ...(profile.preferredCategories || []),
  ]);

  const startupRoles = normalizeStringArray(startup.targetRoles || []);
  const matchedRoles = [];
  let roleScore = 0;

  if (userRoles.length > 0 && startupRoles.length > 0) {
    for (const uRole of userRoles) {
      const uLower = uRole.toLowerCase();
      const exact = startupRoles.find((sRole) => sRole.toLowerCase() === uLower);
      if (exact) {
        matchedRoles.push(exact);
        roleScore = 10;
        break;
      }
      const uTokens = tokenizeText(uRole).filter((t) => t !== 'engineer' && t !== 'developer');
      const partial = startupRoles.find((sRole) => {
        const sLower = sRole.toLowerCase();
        return uTokens.some((t) => sLower.includes(t));
      });
      if (partial) {
        matchedRoles.push(`${uRole} ~ ${partial}`);
        roleScore = Math.max(roleScore, 7);
      }
    }
    if (roleScore === 0 && userRoles.some((r) => /engineer|developer/i.test(r))) {
      roleScore = 3;
    }
  } else if (profile.headline) {
    const headlineLower = profile.headline.toLowerCase();
    const matchedFromHeadline = startupRoles.find((sRole) =>
      tokenizeText(sRole)
        .filter((t) => t !== 'engineer')
        .some((t) => headlineLower.includes(t))
    );
    if (matchedFromHeadline) {
      matchedRoles.push(matchedFromHeadline);
      roleScore = 5;
    }
  }

  const targetInterestCorpus = [
    startup.category || '',
    ...(startup.tags || []),
    ...(founder.focusAreas || []),
    startup.description || '',
  ]
    .join(' ')
    .toLowerCase();

  const matchedInterests = [];
  for (const interest of userInterests) {
    const iLower = interest.toLowerCase();
    const tokens = tokenizeText(interest);
    if (
      targetInterestCorpus.includes(iLower) ||
      (tokens.length > 0 && tokens.some((t) => targetInterestCorpus.includes(t)))
    ) {
      matchedInterests.push(interest);
    }
  }

  const interestScore = Math.min(10, matchedInterests.length * 5);
  const total = Math.min(20, roleScore + interestScore);

  return {
    score: total,
    max: 20,
    matched: [...matchedRoles, ...matchedInterests],
    matchedRoles,
    matchedInterests,
  };
}

function computeEducationAndBuilderScore(profile, startup) {
  const eduList = Array.isArray(profile.education)
    ? profile.education
    : profile.education
      ? [profile.education]
      : [];
  const eduText = eduList.map(formatEducationEntry).filter(Boolean).join(' ').trim();
  const matchedSignals = [];
  let eduPts = 0;

  if (eduText) {
    if (/\b(cs|computer science|software|information technology|it|electrical|ece|ai|ml|data science|engineering|b\.?tech|b\.?e|m\.?tech|mca|bca)\b/i.test(eduText)) {
      eduPts += 4;
      matchedSignals.push('Technical degree background');
    } else {
      eduPts += 2;
      matchedSignals.push('Education listed');
    }

    if (/\b(iit|nit|iiit|bits|stanford|university|institute)\b/i.test(eduText)) {
      eduPts += 1;
    }
  }

  let builderPts = 0;
  const projectsCount = (profile.projects || []).length;
  const builderCorpus = [
    profile.headline || '',
    profile.bio || '',
    profile.resumeText || '',
    ...(profile.projects || []).map((p) => `${p.title} ${p.summary}`),
  ].join(' ');

  if (projectsCount >= 2) {
    builderPts += 3;
    matchedSignals.push(`${projectsCount} shipped projects`);
  } else if (projectsCount === 1) {
    builderPts += 2;
    matchedSignals.push('1 shipped project');
  }

  if (/\b(open[- ]?source|hackathon|founder|co-founder|intern|shipped|built|deployed|production)\b/i.test(builderCorpus)) {
    builderPts += 2;
    matchedSignals.push('Hands-on builder experience');
  } else if (Number(profile.experienceYears) > 0) {
    builderPts += 2;
    matchedSignals.push(`${profile.experienceYears}+ yrs experience`);
  }

  const preferredStages = normalizeStringArray(profile.preferredStages || []);
  if (
    preferredStages.length > 0 &&
    startup.stage &&
    preferredStages.some((st) => startup.stage.toLowerCase().includes(st.toLowerCase()))
  ) {
    builderPts = Math.min(5, builderPts + 1);
    matchedSignals.push(`Stage fit (${startup.stage})`);
  }

  return {
    score: Math.min(10, eduPts + builderPts),
    max: 10,
    matched: matchedSignals,
  };
}

function computeCompletenessScore(profile) {
  const checks = [
    { key: 'name', ok: Boolean(String(profile.name || '').trim()) },
    { key: 'headline', ok: Boolean(String(profile.headline || '').trim()) },
    {
      key: 'education',
      ok: Array.isArray(profile.education)
        ? profile.education.length > 0
        : Boolean(String(profile.education || '').trim()),
    },
    { key: 'skills', ok: Array.isArray(profile.skills) && profile.skills.length > 0 },
    { key: 'projects', ok: Array.isArray(profile.projects) && profile.projects.length > 0 },
    { key: 'interests', ok: Array.isArray(profile.interests) && profile.interests.length > 0 },
    { key: 'targetRoles', ok: Array.isArray(profile.targetRoles) && profile.targetRoles.length > 0 },
  ];

  const completedFields = checks.filter((c) => c.ok).map((c) => c.key);
  const score = Math.round((completedFields.length / checks.length) * 10);

  return {
    score,
    max: 10,
    completedFields,
  };
}

function buildReasons({
  startup,
  founder,
  skillsResult,
  projectsResult,
  rolesInterestsResult,
  eduBuilderResult,
  completenessResult,
}) {
  const reasons = [];

  // 1. Skills explanation
  if (skillsResult.matched.length > 0) {
    const extraAdj =
      skillsResult.adjacent.length > 0
        ? ` (plus adjacent stack: ${skillsResult.adjacent.slice(0, 2).join(', ')})`
        : '';
    reasons.push(
      `Skills overlap: ${skillsResult.matched.slice(0, 5).join(', ')} match ${startup.name}'s stack${extraAdj}.`
    );
  } else if (skillsResult.adjacent.length > 0) {
    reasons.push(
      `Adjacent stack signal: ${skillsResult.adjacent.slice(0, 3).join(', ')} relate to ${startup.name}'s core tech (${skillsResult.startupStackRaw.slice(0, 3).join(', ')}).`
    );
  } else if (skillsResult.userSkillsRaw.length > 0) {
    reasons.push(
      `Stack gap: your listed skills (${skillsResult.userSkillsRaw.slice(0, 3).join(', ')}) do not directly overlap with ${startup.name}'s core stack (${skillsResult.startupStackRaw.slice(0, 3).join(', ')}).`
    );
  } else {
    reasons.push(
      `Add technical skills to evaluate direct overlap with ${startup.name}'s stack (${skillsResult.startupStackRaw.slice(0, 4).join(', ')}).`
    );
  }

  // 2. Projects & domain explanation
  if (projectsResult.alignedProjects.length > 0 && projectsResult.matched.length > 0) {
    reasons.push(
      `Project & domain fit: "${projectsResult.alignedProjects[0]}" aligns with ${startup.name}'s ${startup.category} focus (${projectsResult.matched.slice(0, 3).join(', ')}).`
    );
  } else if (projectsResult.matched.length > 0) {
    reasons.push(
      `Domain alignment: your background references ${projectsResult.matched.slice(0, 4).join(', ')}, relevant to ${startup.name} (${startup.category}).`
    );
  } else if (projectsResult.alignedProjects.length > 0) {
    reasons.push(
      `Project overlap: "${projectsResult.alignedProjects[0]}" demonstrates hands-on work relevant to ${startup.name}.`
    );
  }

  // 3. Interests & target role explanation
  if (rolesInterestsResult.matchedRoles.length > 0 || rolesInterestsResult.matchedInterests.length > 0) {
    const parts = [];
    if (rolesInterestsResult.matchedRoles.length > 0) {
      parts.push(`target roles (${rolesInterestsResult.matchedRoles.slice(0, 2).join(', ')})`);
    }
    if (rolesInterestsResult.matchedInterests.length > 0) {
      parts.push(`interests (${rolesInterestsResult.matchedInterests.slice(0, 3).join(', ')})`);
    }
    const founderFocus = (founder.focusAreas || []).slice(0, 2).join(', ');
    reasons.push(
      `Role & interest alignment: matches ${parts.join(' and ')}${founderFocus ? ` alongside ${founder.name}'s focus on ${founderFocus}` : ''}.`
    );
  }

  // 4. Education / builder / baseline context
  if (reasons.length < 4 && eduBuilderResult.matched.length > 0) {
    reasons.push(
      `Builder & academic context: ${eduBuilderResult.matched.slice(0, 3).join(', ')} fit ${startup.name}'s ${startup.stage || 'current'} stage.`
    );
  }

  if (reasons.length < 2) {
    reasons.push(
      `Profile baseline: ${completenessResult.completedFields.length}/7 core profile sections populated (${completenessResult.completedFields.join(', ') || 'none yet'}).`
    );
  }

  return reasons.slice(0, 4);
}

/**
 * Scores a candidate profile against a startup + founder pair on a 0–100 scale.
 * @param {object} profile
 * @param {object} startup
 * @param {object} founder
 * @returns {{ score: number, breakdown: object, reasons: string[] }}
 */
function scoreCandidateMatch(profile = {}, startup = {}, founder = {}) {
  const skillsResult = computeSkillsScore(profile, startup, founder);
  const projectsResult = computeProjectsAndDomainScore(profile, startup, founder);
  const rolesInterestsResult = computeInterestsAndRolesScore(profile, startup, founder);
  const eduBuilderResult = computeEducationAndBuilderScore(profile, startup);
  const completenessResult = computeCompletenessScore(profile);

  const rawScore =
    skillsResult.score +
    projectsResult.score +
    rolesInterestsResult.score +
    eduBuilderResult.score +
    completenessResult.score;

  const score = Math.max(0, Math.min(100, Math.round(rawScore)));

  const breakdown = {
    skillsOverlap: {
      score: skillsResult.score,
      max: 35,
      matched: skillsResult.matched,
    },
    projectsAndDomain: {
      score: projectsResult.score,
      max: 25,
      matched: projectsResult.matched,
      alignedProjects: projectsResult.alignedProjects,
    },
    interestsAndRoles: {
      score: rolesInterestsResult.score,
      max: 20,
      matched: rolesInterestsResult.matched,
    },
    educationAndBuilder: {
      score: eduBuilderResult.score,
      max: 10,
      matched: eduBuilderResult.matched,
    },
    profileCompleteness: {
      score: completenessResult.score,
      max: 10,
      completedFields: completenessResult.completedFields,
    },
  };

  const reasons = buildReasons({
    startup,
    founder,
    skillsResult,
    projectsResult,
    rolesInterestsResult,
    eduBuilderResult,
    completenessResult,
  });

  return { score, breakdown, reasons };
}

module.exports = {
  scoreCandidateMatch,
};

