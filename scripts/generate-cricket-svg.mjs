import { mkdirSync, writeFileSync } from 'node:fs';

const USERNAME = process.env.GITHUB_USERNAME || 'ARJUNthelakkad';
const TOKEN = process.env.GITHUB_TOKEN;

if (!TOKEN) {
  console.error('Missing GITHUB_TOKEN environment variable.');
  process.exit(1);
}

const LEVEL_COLORS = {
  NONE: '#161822',
  FIRST_QUARTILE: '#4a2518',
  SECOND_QUARTILE: '#8a3b1f',
  THIRD_QUARTILE: '#cc572b',
  FOURTH_QUARTILE: '#ff7a45',
};

async function fetchCalendar(login) {
  const query = `
    query($login: String!) {
      user(login: $login) {
        contributionsCollection {
          contributionCalendar {
            totalContributions
            weeks {
              contributionDays {
                date
                contributionCount
                contributionLevel
              }
            }
          }
        }
      }
    }
  `;

  const res = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${TOKEN}`,
      'Content-Type': 'application/json',
      'User-Agent': 'cricket-contribution-graph',
    },
    body: JSON.stringify({ query, variables: { login } }),
  });

  if (!res.ok) {
    throw new Error(`GitHub GraphQL error: ${res.status} ${await res.text()}`);
  }

  const json = await res.json();
  if (json.errors?.length) {
    throw new Error(json.errors.map((e) => e.message).join('; '));
  }

  const cal = json.data?.user?.contributionsCollection?.contributionCalendar;
  if (!cal) throw new Error(`No contribution calendar found for ${login}`);
  return cal;
}

function buildHeatmapRects(weeks) {
  const startX = 50;
  const startY = 54;
  const cell = 11;
  const gap = 3;
  const rects = [];

  weeks.slice(-53).forEach((week, wIdx) => {
    const x = startX + wIdx * (cell + gap);
    week.contributionDays.forEach((day, dIdx) => {
      const y = startY + dIdx * (cell + gap);
      const fill = LEVEL_COLORS[day.contributionLevel] || LEVEL_COLORS.NONE;
      rects.push(
        `<rect x="${x}" y="${y}" width="${cell}" height="${cell}" rx="2.5" fill="${fill}"><title>${day.date}: ${day.contributionCount} contributions</title></rect>`
      );
    });
  });

  return rects.join('\n      ');
}

function buildSvg(calendar) {
  const heatmap = buildHeatmapRects(calendar.weeks);
  const total = calendar.totalContributions.toLocaleString('en-US');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 840 192" width="840" height="192" role="img" aria-label="${USERNAME} GitHub contributions cricket match">
  <defs>
    <linearGradient id="pitchGrad" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0%" stop-color="#c99e63" stop-opacity="0.16" />
      <stop offset="50%" stop-color="#d8b074" stop-opacity="0.26" />
      <stop offset="100%" stop-color="#c99e63" stop-opacity="0.16" />
    </linearGradient>
    <filter id="ballGlow" x="-60%" y="-60%" width="220%" height="220%">
      <feGaussianBlur stdDeviation="2.2" result="blur" />
      <feMerge>
        <feMergeNode in="blur" />
        <feMergeNode in="SourceGraphic" />
      </feMerge>
    </filter>
    <style>
      .label { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Inter, sans-serif; }
      .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-variant-numeric: tabular-nums; }

      /* 12s 3-ball loop: 0-33% (4!), 33-66% (6!), 66-100% (OUT!) */
      .bowler { animation: bowlerRun 12s linear infinite; }
      .bat { animation: batSwing 12s linear infinite; transform-origin: 530px 98px; }
      .ball { animation: ballFlight 12s linear infinite; }
      .bail-l { animation: bailFlyL 12s linear infinite; transform-origin: 543px 94px; }
      .bail-r { animation: bailFlyR 12s linear infinite; transform-origin: 547px 94px; }
      .fielder-1 { animation: fielderDive 12s ease-in-out infinite; }
      .umpire-l { animation: umpArmL 12s linear infinite; transform-origin: 274px 79px; }
      .umpire-r { animation: umpArmR 12s linear infinite; transform-origin: 278px 79px; }

      .call-4 { animation: show4 12s linear infinite; opacity: 0; }
      .call-6 { animation: show6 12s linear infinite; opacity: 0; }
      .call-out { animation: showOut 12s linear infinite; opacity: 0; }

      .score-0 { animation: s0 12s step-end infinite; }
      .score-1 { animation: s1 12s step-end infinite; }
      .score-2 { animation: s2 12s step-end infinite; }
      .score-3 { animation: s3 12s step-end infinite; }

      @keyframes bowlerRun {
        0%, 2% { transform: translate(225px, 100px); }
        9%, 13% { transform: translate(300px, 100px); }
        25%, 35% { transform: translate(225px, 100px); }
        42%, 46% { transform: translate(300px, 100px); }
        58%, 68% { transform: translate(225px, 100px); }
        75%, 79% { transform: translate(300px, 100px); }
        92%, 100% { transform: translate(225px, 100px); }
      }

      @keyframes batSwing {
        0%, 14.5% { transform: rotate(22deg); }
        16.5% { transform: rotate(-72deg); }
        21%, 47.5% { transform: rotate(22deg); }
        49.5% { transform: rotate(-98deg); }
        55%, 81% { transform: rotate(22deg); }
        83% { transform: rotate(-28deg); }
        89%, 100% { transform: rotate(22deg); }
      }

      @keyframes ballFlight {
        /* Ball 1: Bowled -> 4! to extra cover */
        0%, 8.8% { transform: translate(302px, 95px); opacity: 0; }
        9% { transform: translate(304px, 95px); opacity: 1; }
        13.5% { transform: translate(455px, 105px); opacity: 1; }
        16% { transform: translate(528px, 99px); opacity: 1; }
        25% { transform: translate(112px, 136px); opacity: 1; }
        27%, 41.8% { transform: translate(112px, 136px); opacity: 0; }

        /* Ball 2: Bowled -> 6! lofted high over boundary */
        42% { transform: translate(304px, 95px); opacity: 1; }
        46.5% { transform: translate(460px, 104px); opacity: 1; }
        49% { transform: translate(528px, 98px); opacity: 1; }
        54.5% { transform: translate(310px, 34px); opacity: 1; }
        60% { transform: translate(86px, 58px); opacity: 1; }
        62%, 74.8% { transform: translate(86px, 58px); opacity: 0; }

        /* Ball 3: Yorker -> smashes stumps */
        75% { transform: translate(304px, 95px); opacity: 1; }
        80% { transform: translate(485px, 105px); opacity: 1; }
        83% { transform: translate(545px, 102px); opacity: 1; }
        87% { transform: translate(586px, 102px); opacity: 1; }
        90%, 100% { transform: translate(586px, 102px); opacity: 0; }
      }

      @keyframes bailFlyL {
        0%, 82.9% { transform: translate(0, 0) rotate(0deg); opacity: 1; }
        88% { transform: translate(16px, -16px) rotate(135deg); opacity: 1; }
        94% { transform: translate(22px, -4px) rotate(220deg); opacity: 0; }
        95%, 100% { transform: translate(0, 0) rotate(0deg); opacity: 0; }
      }

      @keyframes bailFlyR {
        0%, 82.9% { transform: translate(0, 0) rotate(0deg); opacity: 1; }
        88% { transform: translate(24px, -12px) rotate(-140deg); opacity: 1; }
        94% { transform: translate(30px, 2px) rotate(-230deg); opacity: 0; }
        95%, 100% { transform: translate(0, 0) rotate(0deg); opacity: 0; }
      }

      @keyframes fielderDive {
        0%, 16% { transform: translate(175px, 134px); }
        24%, 28% { transform: translate(128px, 136px); }
        34%, 100% { transform: translate(175px, 134px); }
      }

      @keyframes umpArmL {
        0%, 49% { transform: rotate(25deg); }
        51%, 62% { transform: rotate(-135deg); }
        65%, 100% { transform: rotate(25deg); }
      }

      @keyframes umpArmR {
        0%, 49% { transform: rotate(-25deg); }
        51%, 62% { transform: rotate(135deg); }
        65%, 83% { transform: rotate(-25deg); }
        84.5%, 94% { transform: rotate(155deg); }
        96%, 100% { transform: rotate(-25deg); }
      }

      @keyframes show4 {
        0%, 16% { opacity: 0; transform: translateY(6px); }
        18%, 29% { opacity: 1; transform: translateY(0); }
        32%, 100% { opacity: 0; transform: translateY(-6px); }
      }

      @keyframes show6 {
        0%, 49% { opacity: 0; transform: translateY(6px); }
        51%, 62% { opacity: 1; transform: translateY(0); }
        65%, 100% { opacity: 0; transform: translateY(-6px); }
      }

      @keyframes showOut {
        0%, 82.5% { opacity: 0; transform: translateY(6px); }
        84.5%, 95% { opacity: 1; transform: translateY(0); }
        98%, 100% { opacity: 0; transform: translateY(-6px); }
      }

      @keyframes s0 { 0%, 17.9% { opacity: 1; } 18%, 100% { opacity: 0; } }
      @keyframes s1 { 0%, 17.9% { opacity: 0; } 18%, 50.9% { opacity: 1; } 51%, 100% { opacity: 0; } }
      @keyframes s2 { 0%, 50.9% { opacity: 0; } 51%, 83.9% { opacity: 1; } 84%, 100% { opacity: 0; } }
      @keyframes s3 { 0%, 83.9% { opacity: 0; } 84%, 99.9% { opacity: 1; } 100% { opacity: 0; } }
    </style>
  </defs>

  <!-- Card Background -->
  <rect x="0.5" y="0.5" width="839" height="191" rx="14" fill="#0b0c10" stroke="rgba(255,255,255,0.09)" />

  <!-- Header -->
  <text x="50" y="29" fill="#f5f1ea" font-size="13" font-weight="600" class="label">@${USERNAME} · Cricket Pitch</text>
  <text x="50" y="43" fill="#9a958c" font-size="10.5" class="label">${total} contributions in the last year</text>

  <!-- Live Looping Scoreboard -->
  <g font-size="11.5" font-weight="600" text-anchor="end" class="mono">
    <text x="789" y="33" fill="#ff7a45" class="score-0">0/0 · 0.0 ov</text>
    <text x="789" y="33" fill="#ff7a45" class="score-1">4/0 · 0.1 ov</text>
    <text x="789" y="33" fill="#ff7a45" class="score-2">10/0 · 0.2 ov</text>
    <text x="789" y="33" fill="#ff5a5f" class="score-3">10/1 · 0.3 ov</text>
  </g>

  <!-- Contribution Heatmap Grid -->
  <g>
      ${heatmap}
  </g>

  <!-- Cricket Field & Pitch Overlay -->
  <g>
    <!-- Boundary Oval -->
    <ellipse cx="420" cy="101" rx="350" ry="45" fill="none" stroke="rgba(245,241,234,0.14)" stroke-width="1" stroke-dasharray="4 4" />

    <!-- Pitch Strip -->
    <rect x="292" y="92" width="256" height="18" rx="3" fill="url(#pitchGrad)" stroke="rgba(245,241,234,0.18)" stroke-width="0.75" />
    <!-- Creases -->
    <line x1="305" y1="90" x2="305" y2="112" stroke="rgba(245,241,234,0.55)" stroke-width="1" />
    <line x1="535" y1="90" x2="535" y2="112" stroke="rgba(245,241,234,0.55)" stroke-width="1" />

    <!-- Bowler End Stumps -->
    <g stroke="#e6c79c" stroke-width="1.4" stroke-linecap="round">
      <line x1="295" y1="96" x2="295" y2="106" />
      <line x1="297.5" y1="96" x2="297.5" y2="106" />
      <line x1="300" y1="96" x2="300" y2="106" />
      <line x1="294.5" y1="95.5" x2="300.5" y2="95.5" stroke="#ff7a45" stroke-width="1.2" />
    </g>

    <!-- Striker End Stumps + Flying Bails -->
    <g stroke="#e6c79c" stroke-width="1.4" stroke-linecap="round">
      <line x1="542" y1="96" x2="542" y2="106" />
      <line x1="544.5" y1="96" x2="544.5" y2="106" />
      <line x1="547" y1="96" x2="547" y2="106" />
    </g>
    <line x1="541.5" y1="95.2" x2="544.5" y2="95.2" stroke="#ff7a45" stroke-width="1.4" stroke-linecap="round" class="bail-l" />
    <line x1="544.8" y1="95.2" x2="547.8" y2="95.2" stroke="#ff7a45" stroke-width="1.4" stroke-linecap="round" class="bail-r" />

    <!-- Umpire -->
    <g>
      <circle cx="276" cy="73" r="3" fill="#f5f1ea" />
      <rect x="272.5" y="70" width="7" height="1.8" rx="0.9" fill="#f5f1ea" />
      <line x1="276" y1="76" x2="276" y2="85" stroke="#f5f1ea" stroke-width="2.4" stroke-linecap="round" />
      <line x1="274" y1="79" x2="270" y2="83" stroke="#f5f1ea" stroke-width="1.5" stroke-linecap="round" class="umpire-l" />
      <line x1="278" y1="79" x2="282" y2="83" stroke="#f5f1ea" stroke-width="1.5" stroke-linecap="round" class="umpire-r" />
      <line x1="274.5" y1="85" x2="273.5" y2="91" stroke="#9a958c" stroke-width="1.6" stroke-linecap="round" />
      <line x1="277.5" y1="85" x2="278.5" y2="91" stroke="#9a958c" stroke-width="1.6" stroke-linecap="round" />
    </g>

    <!-- Non-Striker Batter -->
    <g transform="translate(314, 91)">
      <circle cx="0" cy="-10" r="3" fill="#ff7a45" />
      <line x1="0" y1="-7" x2="0" y2="1" stroke="#f5f1ea" stroke-width="2.6" stroke-linecap="round" />
      <line x1="-1.5" y1="1" x2="-2.5" y2="7" stroke="#f5f1ea" stroke-width="1.7" stroke-linecap="round" />
      <line x1="1.5" y1="1" x2="2.5" y2="7" stroke="#f5f1ea" stroke-width="1.7" stroke-linecap="round" />
      <line x1="2" y1="-3" x2="5" y2="5" stroke="#d8a86a" stroke-width="2" stroke-linecap="round" />
    </g>

    <!-- Striker Batter + Animated Bat -->
    <g transform="translate(531, 100)">
      <circle cx="0" cy="-11" r="3.2" fill="#ff7a45" />
      <line x1="0" y1="-8" x2="0" y2="1" stroke="#f5f1ea" stroke-width="2.8" stroke-linecap="round" />
      <line x1="-1.5" y1="1" x2="-3" y2="7" stroke="#f5f1ea" stroke-width="1.8" stroke-linecap="round" />
      <line x1="1.5" y1="1" x2="3" y2="7" stroke="#f5f1ea" stroke-width="1.8" stroke-linecap="round" />
    </g>
    <line x1="530" y1="98" x2="520" y2="107" stroke="#e4b474" stroke-width="2.6" stroke-linecap="round" class="bat" />

    <!-- Wicketkeeper -->
    <g transform="translate(588, 102)">
      <circle cx="0" cy="-7" r="2.8" fill="#7f9dff" />
      <line x1="0" y1="-4" x2="2" y2="2" stroke="#c8d6ff" stroke-width="2.4" stroke-linecap="round" />
      <line x1="1" y1="2" x2="-2" y2="6" stroke="#c8d6ff" stroke-width="1.6" stroke-linecap="round" />
      <line x1="2.5" y1="2" x2="4.5" y2="6" stroke="#c8d6ff" stroke-width="1.6" stroke-linecap="round" />
    </g>

    <!-- Running Bowler -->
    <g class="bowler">
      <circle cx="0" cy="-11" r="3" fill="#7f9dff" />
      <line x1="0" y1="-8" x2="1" y2="1" stroke="#c8d6ff" stroke-width="2.6" stroke-linecap="round" />
      <line x1="-1" y1="1" x2="-4" y2="7" stroke="#c8d6ff" stroke-width="1.7" stroke-linecap="round" />
      <line x1="2" y1="1" x2="5" y2="6" stroke="#c8d6ff" stroke-width="1.7" stroke-linecap="round" />
    </g>

    <!-- Outfielders -->
    <g class="fielder-1">
      <circle cx="0" cy="-8" r="2.6" fill="#7f9dff" />
      <line x1="0" y1="-5" x2="0" y2="2" stroke="#c8d6ff" stroke-width="2.2" stroke-linecap="round" />
      <line x1="-1.5" y1="2" x2="-2.5" y2="6" stroke="#c8d6ff" stroke-width="1.5" stroke-linecap="round" />
      <line x1="1.5" y1="2" x2="2.5" y2="6" stroke="#c8d6ff" stroke-width="1.5" stroke-linecap="round" />
    </g>
    <g transform="translate(150, 72)">
      <circle cx="0" cy="-8" r="2.6" fill="#7f9dff" />
      <line x1="0" y1="-5" x2="0" y2="2" stroke="#c8d6ff" stroke-width="2.2" stroke-linecap="round" />
      <line x1="-1.5" y1="2" x2="-2.5" y2="6" stroke="#c8d6ff" stroke-width="1.5" stroke-linecap="round" />
      <line x1="1.5" y1="2" x2="2.5" y2="6" stroke="#c8d6ff" stroke-width="1.5" stroke-linecap="round" />
    </g>
    <g transform="translate(675, 76)">
      <circle cx="0" cy="-8" r="2.6" fill="#7f9dff" />
      <line x1="0" y1="-5" x2="0" y2="2" stroke="#c8d6ff" stroke-width="2.2" stroke-linecap="round" />
      <line x1="-1.5" y1="2" x2="-2.5" y2="6" stroke="#c8d6ff" stroke-width="1.5" stroke-linecap="round" />
      <line x1="1.5" y1="2" x2="2.5" y2="6" stroke="#c8d6ff" stroke-width="1.5" stroke-linecap="round" />
    </g>
    <g transform="translate(690, 128)">
      <circle cx="0" cy="-8" r="2.6" fill="#7f9dff" />
      <line x1="0" y1="-5" x2="0" y2="2" stroke="#c8d6ff" stroke-width="2.2" stroke-linecap="round" />
      <line x1="-1.5" y1="2" x2="-2.5" y2="6" stroke="#c8d6ff" stroke-width="1.5" stroke-linecap="round" />
      <line x1="1.5" y1="2" x2="2.5" y2="6" stroke="#c8d6ff" stroke-width="1.5" stroke-linecap="round" />
    </g>

    <!-- Cricket Ball -->
    <g class="ball" filter="url(#ballGlow)">
      <circle cx="0" cy="0" r="3.4" fill="#ff3b30" stroke="#ffd8c7" stroke-width="0.8" />
    </g>

    <!-- Event Callouts -->
    <text x="420" y="70" text-anchor="middle" fill="#ff7a45" font-size="16" font-weight="700" class="mono call-4">FOUR! +4</text>
    <text x="420" y="70" text-anchor="middle" fill="#ffd166" font-size="17" font-weight="700" class="mono call-6">SIX! +6</text>
    <text x="420" y="70" text-anchor="middle" fill="#ff5a5f" font-size="16" font-weight="700" class="mono call-out">BOWLED! OUT</text>
  </g>

  <!-- Footer Legend -->
  <g font-size="10" fill="#9a958c" class="label">
    <text x="50" y="173">Live contribution heatmap · auto-updated daily</text>
    <text x="676" y="173" text-anchor="end">Less</text>
    <rect x="684" y="164" width="10" height="10" rx="2" fill="#161822" />
    <rect x="698" y="164" width="10" height="10" rx="2" fill="#4a2518" />
    <rect x="712" y="164" width="10" height="10" rx="2" fill="#8a3b1f" />
    <rect x="726" y="164" width="10" height="10" rx="2" fill="#cc572b" />
    <rect x="740" y="164" width="10" height="10" rx="2" fill="#ff7a45" />
    <text x="758" y="173">More</text>
  </g>
</svg>`;
}

const calendar = await fetchCalendar(USERNAME);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/cricket-match.svg', buildSvg(calendar), 'utf8');
console.log(`Generated dist/cricket-match.svg for ${USERNAME} (${calendar.totalContributions} contributions)`);
