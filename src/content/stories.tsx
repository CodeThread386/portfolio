/* Everything the "Read more" pages say. Numbers and roles here should match what a reader can check on GitHub. */
import type { ReactNode } from 'react';

export interface Story {
  id: string;
  title: string;
  one?: string;
  numbers?: [value: string, meaning: string][];
  parts?: { t: string; body: ReactNode }[];
  note?: { t: string; body: ReactNode }; // the one thing worth remembering, set beside the story
  facts?: [name: string, value: ReactNode][];
  wide?: ReactNode; // leadership, awards and education lay themselves out
}

const link = (text: string, href: string) => <a href={href}>{text}</a>;

export const work: Story[] = [
  {
    id: 'itc',
    title: 'ITC India',
    one: 'The official website of the IEEE International Test Conference India, for 2026 and now 2027.',
    numbers: [
      ['1,700+', 'international participants in 2026'],
      ['96 of 121', 'merged pull requests for 2026 were mine'],
      ['2 editions', '2026, and now 2027'],
    ],
    parts: [
      { t: 'The problem', body: <p>A large international conference needed one website for its programme, registration and fellowship applications. The organisers were not technical, and details kept changing until it opened.</p> },
      {
        t: 'What I did for 2026',
        body: (
          <ul>
            <li><b>Built the public site with a small team:</b> agenda, programme, keynotes, registration, pricing, sponsors and fellowship results, all working on phones.</li>
            <li><b>Worked straight from the organisers’ requests:</b> 170 commits, merged in small steps over eight months.</li>
            <li><b>Fitted into a larger system:</b> a teammate built the fellowship review tools behind it, with sign-in, approvals and data export.</li>
          </ul>
        ),
      },
    ],
    note: { t: 'Now, the 2027 edition', body: <p><b>This time I am the main developer.</b> I have built the landing page, the call for papers and the committee page, set the site up for search engines, and kept the 2026 site as an archive.</p> },
    facts: [['Role', 'Full-stack web developer'], ['Team', 'Small team from IEEE VIT'], ['2026 edition', 'December 2025 to July 2026'], ['2027 edition', 'since November 2026'], ['Built with', 'React 19, TypeScript and Firebase, with Next.js 16 and Cloudflare in 2026 and Vite in 2027'], ['Visit', link('itctestweekindia.org', 'https://itctestweekindia.org/')]],
  },
  {
    id: 'argus',
    title: 'Argus',
    one: 'AI agents that watch live security alerts and decide what to do about each one.',
    numbers: [
      ['73', 'live decisions, none misclassified'],
      ['13', 'real blocks in a real firewall'],
      ['3rd Prize', 'ForgeAI hackathon'],
    ],
    parts: [
      { t: 'The problem', body: <p>Security teams get more alerts than people can read, so real attacks hide in the noise.</p> },
      {
        t: 'What we built in 24 hours',
        body: (
          <ul>
            <li><b>A real fight, safely sealed:</b> three AI attackers go after vulnerable machines on an isolated network, and Suricata raises the alerts.</li>
            <li><b>Triage that grows with the load:</b> plain code groups alerts into incidents, then one to eight agents look up known vulnerabilities and choose to watch, escalate or block.</li>
            <li><b>Sides that cannot cheat:</b> attackers and defenders have separate database roles, and attack tools refuse any target outside the test network.</li>
          </ul>
        ),
      },
    ],
    note: { t: 'The hard decision', body: <p>In one live run it blocked the victim: an alert on a hacked machine’s reply names that machine as the sender. So the AI no longer decides who attacked. <b>Plain code works that out first, and only then may an agent touch the firewall.</b></p> },
    facts: [['Role', 'AI lead, team of two'], ['When', 'September 2026'], ['Built with', 'TypeScript, Next.js, Docker, Suricata, PostgreSQL, Prisma, LLM agents'], ['Source', link('AI-SOC on GitHub', 'https://github.com/mridulk-dev/AI-SOC')]],
  },
  {
    id: 'proofstamp',
    title: 'ProofStamp',
    one: 'Lets a creator prove they made something, and when.',
    numbers: [
      ['1st Prize', 'June 2026'],
      ['3 services', 'web app, API and media service'],
      ['4 layers', 'of evidence in every stamp'],
    ],
    parts: [
      { t: 'The problem', body: <p>Copying a photo or a song is easy. Proving you made it first is not. Registration is slow, and emailing a file to yourself proves very little.</p> },
      {
        t: 'What I built',
        body: (
          <ul>
            <li><b>The stamp:</b> a SHA-256 fingerprint, a signature from the creator’s own key, a timestamp from an outside authority (RFC 3161) and a daily anchor in Bitcoin.</li>
            <li><b>An invisible watermark:</b> a mark hidden inside images, so a recompressed copy is still recognised.</li>
            <li><b>Evidence a creator can use:</b> a certificate, an evidence pack and a draft takedown notice.</li>
            <li><b>The deployment:</b> the whole system on AWS, as a solo course project.</li>
          </ul>
        ),
      },
    ],
    note: { t: 'The hard decision', body: <p>Why should anyone trust my database? They should not have to. Each stamp carries its own evidence, so <b>the proof can be checked even if ProofStamp disappears.</b></p> },
    facts: [['Role', 'Founder and main developer'], ['When', '2026'], ['Built with', 'React, Node.js, Python, FastAPI, PostgreSQL, Prisma, Docker, AWS'], ['Source', link('ProofStamp on GitHub', 'https://github.com/CodeThread386/ProofStamp')]],
  },
  {
    id: 'kairos',
    title: 'Kairos',
    one: 'Search for AI assistants that starts while you are still speaking.',
    numbers: [
      ['89.5%', 'evidence found, up from 62.7%'],
      ['1.5 ms', 'median search over 2,215 passages'],
      ['Top 500', 'teams, Samsung PRISM hackathon'],
    ],
    parts: [
      { t: 'The problem', body: <p>Most assistants wait for your whole question. But speech holds several requests at once, and people change their mind halfway.</p> },
      {
        t: 'What we built',
        body: (
          <ul>
            <li><b>Search that starts early:</b> in our tests it always began before the speaker finished, with no false starts.</li>
            <li><b>Several questions in one sentence:</b> it splits them and runs keyword and meaning search on each, in parallel.</li>
            <li><b>Answers you can check:</b> every sentence cites its source, and weak evidence is called uncertain, not guessed.</li>
            <li><b>Tested on unseen text:</b> on a handbook we never tuned for, it found 72.2% of the evidence, against 55.6% for the usual way.</li>
          </ul>
        ),
      },
    ],
    note: { t: 'The hard decision', body: <p>When should it start? Searching on every few words was early, but 14.3% of messages that needed nothing set it off. Waiting for the end was clean but late. <b>We chose simple rules that wait for a real request to form.</b></p> },
    facts: [['Role', 'Primary member, team of three'], ['When', 'October 2026'], ['Built with', 'Python, FastAPI, BM25, embeddings, WebSocket, Docker'], ['Source', link('kairos-streaming-rag on GitHub', 'https://github.com/CodeThread386/kairos-streaming-rag')]],
  },
  {
    id: 'aquaspatial',
    title: 'AquaSpatial',
    one: 'Map analysis split across seven services.',
    numbers: [
      ['34%', 'faster answers, from 3.2 s to 2.1 s'],
      ['512 MB', 'of memory, down from 1.1 GB'],
      ['3rd Prize', 'September 2025'],
    ],
    parts: [
      { t: 'The problem', body: <p>Analysing map data is heavy work. Done one step after another, it kept people waiting and filled the server’s memory.</p> },
      {
        t: 'What we built',
        body: (
          <ul>
            <li><b>Seven small services</b> in Flask on PostgreSQL, with a Leaflet map in front.</li>
            <li><b>Work spread out with Ray,</b> so the slow analysis runs in parallel instead of in one line.</li>
            <li><b>Predictions</b> from XGBoost and PyTorch models behind the map.</li>
          </ul>
        ),
      },
    ],
    facts: [['Role', 'Developer, team of six'], ['When', 'September 2025'], ['Built with', 'Python, Flask, PostgreSQL, Ray, XGBoost, PyTorch, Leaflet']],
  },
  {
    id: 'noxis',
    title: 'Noxis',
    one: 'An early warning for ransomware on Android.',
    numbers: [
      ['3rd Prize', 'January 2026'],
      ['6 signs', 'of ransomware watched for'],
      ['No root', 'access to the phone needed'],
    ],
    parts: [
      { t: 'The problem', body: <p>Most protection looks for viruses it already knows. New ransomware is not on the list, and by the time it is, the files are gone.</p> },
      {
        t: 'What we built',
        body: (
          <ul>
            <li><b>Behaviour, not names:</b> files changing in bulk, scrambled writes and mass deletes count against an app, and a TensorFlow Lite model scores the risk.</li>
            <li><b>Decoy files:</b> nothing honest touches them, so one touch raises the alarm.</li>
            <li><b>Damage control:</b> suspicious files are quarantined, and copies are kept before risky changes.</li>
            <li><b>A local VPN layer:</b> it blocks malicious domains and flags personal data on its way out.</li>
          </ul>
        ),
      },
    ],
    note: { t: 'What it cannot do', body: <p>It is a prototype. Android does not let an app stop system apps or read encrypted traffic, so Noxis works from file behaviour and domain names.</p> },
    facts: [['Role', 'Main developer in a small team'], ['When', 'January 2026'], ['Built with', 'Kotlin, TensorFlow Lite, Room, Android VPN service'], ['Source', link('Noxis on GitHub', 'https://github.com/CodeThread386/Noxis')]],
  },
  {
    id: 'slipring',
    title: 'Slip Ring inventory',
    one: 'Stock tracking for Power Systems Engineering and Consulting, a client that repairs slip rings.',
    parts: [
      { t: 'The problem', body: <p>The client counted stock by hand in Excel. Repaired rings of one type are interchangeable, so what matters is what came in and what went out.</p> },
      {
        t: 'What we built',
        body: (
          <ul>
            <li><b>One log of every movement:</b> each receipt and dispatch is an entry tied to a gate pass.</li>
            <li><b>Totals that cannot drift:</b> they are never stored, only worked out from the log.</li>
            <li><b>Corrections in the open:</b> a correction is a new entry, so every number can be traced.</li>
            <li><b>Views for daily work:</b> what is due, stock by company, orders and dispatches, behind a sign-in.</li>
          </ul>
        ),
      },
    ],
    facts: [['Role', 'Freelance developer, with a teammate'], ['When', '2026'], ['Built with', 'Next.js, TypeScript, Prisma, PostgreSQL']],
  },
  {
    id: 'sprout',
    title: 'Sprout',
    one: 'Research: can a parser learn a language that has very little data?',
    numbers: [
      ['88.73%', 'accuracy on Irish, up from 87.63%'],
      ['3 runs', 'trained separately, a gain in each'],
      ['250', 'generated sentences let in safely'],
    ],
    parts: [
      { t: 'The question', body: <p>Computers learn grammar from thousands of labelled sentences. Languages such as Irish and Wolof have few. Can a system write its own practice sentences and learn from them safely?</p> },
      { t: 'The method', body: <p>A language model drafts sentences. Two different parsers must agree on their structure. Then <b>a gate keeps a batch only if accuracy on real sentences holds.</b></p> },
      { t: 'What we found', body: <p>The gain came from adding a frozen language encoder, not from generated text. Over ten rounds the gate let in 250 generated sentences, and accuracy ended where it began.</p> },
    ],
    note: { t: 'What it means', body: <p>So far, generated sentences <b>do no harm, but do not help yet.</b> Maltese, Wolof and Sanskrit are next.</p> },
    facts: [['Role', 'Research, with a small team'], ['When', '2026'], ['Status', 'Copyright and patent applied for'], ['Built with', 'Python, PyTorch, XLM-R, Universal Dependencies']],
  },
];

export const experience: Story[] = [
  {
    id: 'twilio',
    title: 'Twilio',
    one: 'Software Engineering Intern, May to June 2026, remote.',
    parts: [
      { t: 'The problem', body: <p>Twilio was building a support agent that can take actions, not only answer questions. An agent that can change real orders is only as safe as the checks around it.</p> },
      {
        t: 'What I built',
        body: (
          <ul>
            <li><b>Who are you?</b> Sign-in with Firebase, checked on every request.</li>
            <li><b>Is this order yours?</b> An ownership check on each order before anything is read or changed.</li>
            <li><b>Are you sure?</b> Anything that changes an order needs a clear yes from the customer.</li>
            <li><b>The connection to shipping:</b> the agent works on live orders through the Shiprocket API.</li>
          </ul>
        ),
      },
    ],
    facts: [['Role', 'Software Engineering Intern'], ['When', 'May to June 2026'], ['Where', 'Remote'], ['Built with', 'Firebase Auth, Firestore, JWT, Shiprocket API']],
  },
  {
    id: 'freelance',
    title: 'Freelance',
    one: 'Full-stack work for clients, 2026 to now.',
    parts: [
      { t: 'Power Systems Engineering and Consulting', body: <p>With a teammate, I replaced a hand-kept Excel sheet with <a href="#slipring">an inventory system</a>. <b>Its totals always come from the log, so they always add up.</b></p> },
      { t: 'A second client', body: <p>I am building a platform for booking services and managing technicians. It is in development.</p> },
    ],
    facts: [['Role', 'Full-stack developer'], ['When', '2026 to now'], ['Built with', 'Next.js, TypeScript, Prisma, PostgreSQL']],
  },
];

export const about: Story[] = [
  {
    id: 'leadership',
    title: "Leadership",
    wide: (
      <><div className="three">
    <div><h3>IEEE VIT</h3><h4>Development Head</h4><p className="when">Since October 2026, lead from April 2025</p><p>A branch of 100+ members and 10+ events with 4,500+ people. I created FaultLine, a contest where teams audit each other’s broken code, and SponsorFlow, which automates sponsor outreach.</p></div>
    <div><h3>Student Council</h3><h4>Member Secretary, VIT</h4><p className="when">August 2025 to May 2026</p><p>I led financial audits across 50+ clubs, helped run events for more than 5,000 people and managed orientation for 2,000+ new students.</p></div>
    <div><h3>Makeathon 27</h3><h4>Web and Tech Organiser</h4><p className="when">Since October 2026</p><p>A hackathon at VIT for electrical and computer science students. I am building its site, which expects more than 12,000 visitors.</p></div></div></>
    ),
  },
  {
    id: 'awards',
    title: "Awards",
    wide: (
      <><ul className="medals">
    <li><b>1st</b><span><a href="#proofstamp">ProofStamp</a>, June 2026</span></li><li><b>3rd</b><span><a href="#argus">Argus</a>, ForgeAI, September 2026</span></li><li><b>3rd</b><span><a href="#noxis">Noxis</a>, January 2026</span></li><li><b>3rd</b><span><a href="#aquaspatial">AquaSpatial</a>, September 2025</span></li><li><b>Top 500</b><span><a href="#kairos">Kairos</a>, Samsung PRISM Gen AI Hackathon, October 2026</span></li><li><b>School</b><span>Olympiad gold in maths and in science, bronze in cyber</span></li></ul></>
    ),
  },
  {
    id: 'education',
    title: "Education",
    wide: (
      <><dl className="facts">
    <div><dt>VIT Vellore, 2024 to 2028</dt><dd>B.Tech Computer Science and Engineering, specialising in cyber security. CGPA 9.17 out of 10, and second in the branch in first year.</dd></div>
    <div><dt>Billabong High International School, Bhopal</dt><dd>Class XII, 94.2%</dd></div>
    <div><dt>ICSE Class X, 2022</dt><dd>98.4%, third in Madhya Pradesh and Chhattisgarh</dd></div></dl></>
    ),
  },
];
