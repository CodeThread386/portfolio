import { useEffect, useState, type MouseEvent } from 'react';

const dialog = () => document.getElementById('paper') as HTMLDialogElement;

function save() {
  const a = document.createElement('a');
  a.href = 'resume.pdf';
  a.download = 'Sarthak-Trivedi-Resume.pdf';
  a.click();
}

export default function Resume() {
  const [pdf, setPdf] = useState(false);
  /* put resume.pdf in public/ and the button appears */
  useEffect(() => {
    fetch('resume.pdf', { method: 'HEAD' })
      .then((r) => setPdf(r.ok))
      .catch(() => {});
  }, []);
  const backdrop = (e: MouseEvent<HTMLDialogElement>) => e.target === e.currentTarget && e.currentTarget.close();
  return (
    <dialog id="paper" aria-label="Resume" onClick={backdrop}>
      <div className="bar">
        <b>Resume</b>
        <button id="save" type="button" hidden={!pdf} onClick={save}>Save as PDF</button>
        <button id="shut" type="button" onClick={() => dialog().close()}>Close</button>
      </div>
      <div className="sheet"><header><h2>Sarthak Trivedi</h2><p><b>Software Engineer</b>, Vellore, India</p><p><a href="mailto:sarthaktrivedi386@gmail.com">sarthaktrivedi386@gmail.com</a> | <a href="https://github.com/CodeThread386">github.com/CodeThread386</a> | <a href="https://linkedin.com/in/starritvheadki">linkedin.com/in/starritvheadki</a></p></header>
      <h3>Education</h3>
      <div className="r"><div><b>VIT Vellore</b>, B.Tech Computer Science and Engineering (Cyber Security), CGPA 9.17/10</div><span>2024 to 2028</span></div>
      <ul><li>Second in the branch in first year. School: Class XII 94.2%, ICSE Class X 98.4% (State Rank 3, Madhya Pradesh and Chhattisgarh).</li></ul>
      <h3>Experience</h3>
      <div className="r"><div><b>Software Engineering Intern</b>, Twilio, California (remote)</div><span>May to Jun 2026</span></div>
      <ul><li>Built the sign-in and access control that lets a support agent act on real orders, using Firebase Auth, Firestore and the Shiprocket API.</li><li>Scoped every request to the signed-in customer with per-order ownership checks, and required a confirmation before any change.</li></ul>
      <div className="r"><div><b>Web Developer (Full Stack)</b>, ITC India 2026 and 2027 (IEEE International Test Conference India)</div><span>2025 to present</span></div>
      <ul><li><b>2026 edition</b> (Dec 2025 to Jul 2026): built the official conference site for 1,700+ international participants with a small team: 170 commits and 96 of its 121 merged pull requests, on Next.js 16, React 19 and Firebase.</li><li>Turned non-technical organisers’ changing requests into the agenda, programme, registration and fellowship results pages.</li><li><b>2027 edition</b> (since Nov 2026): main developer. Built the landing page, call for papers and committee page, and set the site up for search engines.</li></ul>
      <div className="r"><div><b>Freelance Full-Stack Developer</b>, client projects</div><span>2026 to present</span></div>
      <ul><li>With a teammate, replaced a client’s Excel stock tracking with a Next.js, Prisma and PostgreSQL app. Totals are always computed from the entry log and never stored.</li><li>Building a service booking and technician management platform for a second client (in development).</li></ul>
      <h3>Projects</h3>
      <div className="r"><div><b>Argus</b>, multi-agent AI security operations centre, 3rd Prize, ForgeAI</div><span>Sep 2026</span></div>
      <ul><li>AI lead in a team of two. AI attackers against AI defenders on an isolated network. Triage agents scale from 1 to 8 with load: 73 live decisions with none misclassified, 13 real firewall blocks.</li></ul>
      <div className="r"><div><b>ProofStamp</b>, proof of authorship for creators, 1st Prize</div><span>Jun 2026</span></div>
      <ul><li>SHA-256 fingerprints, creator signatures, RFC 3161 timestamps, a daily Bitcoin anchor, invisible watermarks and C2PA. Deployed on AWS.</li></ul>
      <div className="r"><div><b>Kairos</b>, streaming search for language models, Top 500 teams, Samsung PRISM</div><span>Oct 2026</span></div>
      <ul><li>Hybrid BM25 and embedding retrieval that starts mid-sentence: evidence recall 62.7% to 89.5% against batch retrieval, 1.5 ms median over 2,215 chunks.</li></ul>
      <div className="r"><div><b>AquaSpatial</b>, distributed map analysis, team of six, 3rd Prize</div><span>Sep 2025</span></div>
      <ul><li>Seven Flask services on PostgreSQL. Ray cut response time 34% (3.2 s to 2.1 s) and memory from 1.1 GB to 512 MB.</li></ul>
      <div className="r"><div><b>Sprout</b>, research on parsing languages with little data</div><span>2026</span></div>
      <ul><li>Raised Irish parsing accuracy from 87.63 to 88.73 across three seeds with a frozen language encoder. Copyright and patent applied for.</li></ul>
      <h3>Skills</h3>
      <p><b>Languages:</b> Java, Python, TypeScript, Kotlin, SQL. <b>Web:</b> React, Next.js, Node.js, Flask, JWT. <b>AI:</b> LLM agents, RAG, PyTorch, TensorFlow Lite, XGBoost. <b>Data and cloud:</b> PostgreSQL, Prisma, Firebase, AWS, Cloudflare, Docker, Ray.</p>
      <h3>Leadership and awards</h3>
      <ul><li><b>Development Head, IEEE VIT</b> (since Oct 2026; web and cyber security lead from Apr 2025): 100+ member branch, 10+ events, 4,500+ participants. Created the FaultLine contest and the SponsorFlow outreach tool.</li><li><b>Member Secretary, VIT Student Council</b> (Aug 2025 to May 2026): audits across 50+ clubs, events for 5,000+ people.</li><li><b>Hackathons:</b> 1st Prize (ProofStamp), 3rd Prize (Argus, Noxis, AquaSpatial). Taught blockchain to 180+ students.</li></ul>
      </div>
    </dialog>
  );
}
