
import fs from 'node:fs';

const username = process.env.GITHUB_USERNAME;
const token = process.env.GITHUB_TOKEN;

const query = `
query($login: String!) {
  user(login: $login) {
    login
    followers {
      totalCount
    }
    repositories(
      first: 100
      ownerAffiliations: OWNER
      isFork: false
      privacy: PUBLIC
    ) {
      nodes {
        stargazerCount
        languages(first: 100) {
          edges {
            size
            node {
              name
            }
          }
        }
      }
      pageInfo {
        hasNextPage
      }
    }
    contributionsCollection {
      totalCommitContributions
      totalRepositoriesWithContributedCommits
    }
    pullRequests {
      totalCount
    }
    issues {
      totalCount
    }
  }
}`;

const response = await fetch(
    'https://api.github.com/graphql',
    {
        method: 'POST',
        headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json'
        },
        body: JSON.stringify({
            query,
            variables: { login: username }
        })
    }
);

const result = await response.json();

if (!response.ok || result.errors || !result.data?.user) {
    throw new Error(JSON.stringify(result.errors ?? result));
}

const user = result.data.user;
const repositories = user.repositories.nodes;

const stars = repositories.reduce(
    (sum, repo) => sum + repo.stargazerCount,
    0
);

const languages = {};

for (const repo of repositories) {
    for (const edge of repo.languages.edges) {
        const name = edge.node.name;

        languages[name] =
            (languages[name] ?? 0) + edge.size;
    }
}

const total = Object.values(languages)
    .reduce((sum, size) => sum + size, 0);

const topLanguages = Object.entries(languages)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 4);

const escapeXml = value => String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

const yellow = '#FCEE09';
const cyan = '#00F0FF';
const red = '#FF3158';
const muted = '#647985';

const stats = [
    ['STARS', stars],
    ['COMMITS / YEAR',
        user.contributionsCollection.totalCommitContributions],
    ['PULL REQUESTS', user.pullRequests.totalCount],
    ['ISSUES', user.issues.totalCount],
    ['REPOSITORIES',
        user.contributionsCollection.totalRepositoriesWithContributedCommits],
    ['FOLLOWERS', user.followers.totalCount]
];

const statsSvg = stats.map(([label, value], i) => `
  <text x="45" y="${194 + i * 30}"
        fill="${cyan}" font-size="13">
    ${label}
  </text>
  <text x="385" y="${194 + i * 30}"
        fill="${yellow}" font-size="15"
        text-anchor="end">
    ${value}
  </text>
`).join('');

const languagesSvg = topLanguages.map(
    ([name, size], i) => {
        const percent = total ? size / total * 100 : 0;
        const y = 188 + i * 48;

        const segments = Array.from(
            { length: 25 },
            (_, j) => `
        <rect x="${455 + j * 11}"
              y="${y + 10}"
              width="8" height="10"
              fill="${j < Math.round(percent / 4)
                    ? yellow : '#26343D'}"/>
      `
        ).join('');

        return `
      <text x="455" y="${y}"
            fill="${cyan}" font-size="13">
        ${escapeXml(name.toUpperCase())}
      </text>
      <text x="730" y="${y}"
            fill="${yellow}" font-size="13"
            text-anchor="end">
        ${percent.toFixed(1)}%
      </text>
      ${segments}
    `;
    }
).join('');

const svg = `
<svg xmlns="http://www.w3.org/2000/svg"
     width="800" height="420"
     viewBox="0 0 800 420">

  <defs>
    <pattern id="grid"
             width="20" height="20"
             patternUnits="userSpaceOnUse">
      <path d="M20 0H0V20"
            fill="none"
            stroke="#15232D"
            stroke-width="0.5"/>
    </pattern>

    <pattern id="scanlines"
             width="4" height="4"
             patternUnits="userSpaceOnUse">
      <rect width="4" height="1"
            fill="#FFFFFF" opacity="0.025"/>
    </pattern>
  </defs>

  <style>
    text {
      font-family: 'Courier New', monospace;
      font-weight: bold;
    }

    .status {
      animation: pulse 2s infinite;
    }

    .glitch {
      animation: glitch 5s infinite;
    }

    @keyframes pulse {
      0%, 100% { opacity: 1; }
      50% { opacity: 0.3; }
    }

    @keyframes glitch {
      0%, 90%, 100% { transform: translateX(0); }
      92% { transform: translateX(-3px); }
      94% { transform: translateX(3px); }
      96% { transform: translateX(-1px); }
    }
  </style>

  <rect width="800" height="420"
        fill="#090D13"/>

  <rect width="800" height="420"
        fill="url(#grid)"/>

  <!-- HEADER -->

  <path d="M20 45V20H240
           M560 20H780V45"
        fill="none"
        stroke="${yellow}"
        stroke-width="2"/>

  <circle class="status"
          cx="307" cy="27" r="4"
          fill="${cyan}"/>

  <text x="400" y="31"
        fill="${cyan}" font-size="11"
        letter-spacing="3"
        text-anchor="middle">
    SYSTEM ONLINE
  </text>

  <text class="glitch"
        x="403" y="78"
        fill="${red}" opacity="0.5"
        font-size="43" font-style="italic"
        text-anchor="middle">
    MOONWALKER
  </text>

  <text x="400" y="76"
        fill="${yellow}"
        font-size="43" font-style="italic"
        text-anchor="middle">
    MOONWALKER
  </text>

  <text x="400" y="101"
        fill="${cyan}" font-size="12"
        letter-spacing="3"
        text-anchor="middle">
    .NET // DESKTOP // AI
  </text>

  <!-- TELEMETRY PANEL -->

  <path d="M20 125H390L410 145
           V380H40L20 360Z"
        fill="#10151C"
        stroke="${yellow}"/>

  <path d="M20 125H140L130 131H20Z"
        fill="${yellow}"/>

  <text x="45" y="153"
        fill="${yellow}" font-size="15">
    01 // GITHUB TELEMETRY
  </text>

  <path d="M45 165H385"
        stroke="#514E17"/>

  ${statsSvg}

  <!-- LANGUAGE PANEL -->

  <path d="M430 125H760L780 145
           V380H450L430 360Z"
        fill="#10151C"
        stroke="${cyan}"/>

  <path d="M430 125H550L540 131H430Z"
        fill="${cyan}"/>

  <text x="455" y="153"
        fill="${yellow}" font-size="15">
    02 // LANGUAGE DATA
  </text>

  <path d="M455 165H755"
        stroke="#23545D"/>

  ${languagesSvg}

  <!-- FOOTER -->

  <text x="20" y="404"
        fill="${muted}" font-size="10">
    NETRUNNER INTERFACE // V1.0
  </text>

  <text x="780" y="404"
        fill="${red}" font-size="10"
        text-anchor="end">
    STATUS: OPERATIONAL
  </text>

  <rect width="800" height="420"
        fill="url(#scanlines)"/>

</svg>`;

fs.mkdirSync('assets', { recursive: true });

fs.writeFileSync(
    'assets/cyberpunk.svg',
    svg.trim()
);

console.log('Cyberpunk HUD generated successfully.');
