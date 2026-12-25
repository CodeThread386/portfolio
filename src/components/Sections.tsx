import { useEffect, useRef, useState, type ReactNode } from 'react';
import { LilyPad, Garland, type ArtName } from './Art';
import { GITHUB, ViewToggle, type Props } from './Header';
import Stories from './Story';
import { about, experience, work } from '../content/stories';
import github from '../content/github.json';

const EMAIL = 'sarthaktrivedi386@gmail.com';

/* every section is the same stone frame round its words */
function Section({ id, name, reading, children }: { id: string; name: string; reading?: boolean; children: ReactNode }) {
  return (
    <section id={id} data-name={name}>
      <div className={reading ? 'plate reading' : 'plate'}>
        <div className="win">
          <div className="body">{children}</div>
        </div>
      </div>
    </section>
  );
}

const open = (section: { id: string }[], shown: string | null) => section.some((s) => s.id === shown);

export function Home({ ui, page }: Props) {
  return (
    <Section id="home" name="Home">
      <div className="gist me2">
        <div className="photo">
          <Garland />
          <img src="me.webp" width="480" height="480" alt="Sarthak Trivedi, smiling" />
        </div>
        <h1>
          <span className="hi">Hi, I’m</span> <span className="nm">Sarthak</span> <span className="nm">Trivedi</span>
        </h1>
        <div className="rest">
          <p className="role">I’m a software engineer</p>
          <p className="intro">I build web platforms and AI systems that people actually use. I am in my third year of computer science at VIT Vellore, I interned at Twilio, and I am looking for roles in software development and applied AI and ML.</p>
          <dl className="proof">
            <div><dd>{github.contributions.toLocaleString('en')}</dd><dt>GitHub contributions in the last year</dt></div>
            <div><dd>{github.merged}</dd><dt>pull requests merged</dt></div>
            <div><dd>1,700+</dd><dt>people on a site I helped build</dt></div>
            <div><dd>4</dd><dt>hackathon prizes</dt></div>
          </dl>
          <p className="go quick">
            <a href="#resume">Resume</a>
            <a href={GITHUB}>GitHub</a>
            <ViewToggle ui={ui} page={page} />
          </p>
        </div>
      </div>
    </Section>
  );
}

const BEST: { id: ArtName; name: string; tag: string; line: string; more: string }[] = [
  { id: 'itc', name: 'ITC India', tag: '2026 and 2027', line: 'The official site of an IEEE conference, used by 1,700+ people.', more: ' 96 of the 121 pull requests for 2026 are mine.' },
  { id: 'argus', name: 'Argus', tag: '3rd Prize', line: 'AI agents that judge live security alerts.', more: ' 73 decisions, none misclassified. I was the AI lead in a team of two.' },
  { id: 'proofstamp', name: 'ProofStamp', tag: '1st Prize', line: 'Proves a creator made something first.', more: ' I founded it and was its main developer.' },
  { id: 'kairos', name: 'Kairos', tag: 'Top 500', line: 'Search that starts while you are still speaking.', more: ' Finds 89.5% of the evidence, up from 62.7%.' },
];

export function Work({ ui, page }: Props) {
  return (
    <Section id="work" name="Work" reading={open(work, ui.shown)}>
      <div className="gist" hidden={open(work, ui.shown)}>
        <h2>Work</h2>
        <div className="best">
          {BEST.map((b) => (
            <a key={b.id} href={'#' + b.id} data-art={b.id}>
              <LilyPad name={b.id} />
              <span>
                <b>{b.name} <small className="tag">{b.tag}</small></b>
                <em>{b.line}<span className="long">{b.more}</span></em>
                <i>Read more</i>
              </span>
            </a>
          ))}
        </div>
        <p className="also">Also: <a href="#aquaspatial">AquaSpatial</a> <a href="#noxis">Noxis</a> <a href="#slipring">Slip Ring inventory</a> <a href="#sprout">Sprout, research</a></p>
      </div>
      <Stories stories={work} section="work" ui={ui} page={page} />
    </Section>
  );
}

const ROWS = [
  { id: 'twilio', where: 'Twilio', role: 'Software Engineering Intern', when: 'May to June 2026, remote', line: 'I built the checks that let a support agent act only for the right customer.' },
  { id: 'itc', where: 'ITC India', role: 'Full-stack Web Developer', when: 'The 2026 edition, and now 2027', line: 'I built the 2026 conference site with a small team, and 96 of its 121 pull requests are mine. For 2027 I am the main developer.' },
  { id: 'freelance', where: 'Freelance', role: 'Full-stack Developer', when: '2026 to now', line: 'An inventory system for one client, and a service booking platform now in development.' },
];

export function Experience({ ui, page }: Props) {
  return (
    <Section id="experience" name="Experience" reading={open(experience, ui.shown)}>
      <div className="gist" hidden={open(experience, ui.shown)}>
        <h2>Experience</h2>
        <div className="rows">
          {ROWS.map((r) => (
            <a key={r.id} href={'#' + r.id}>
              <b>{r.where}</b>
              <span><strong>{r.role}</strong><small>{r.when}</small><em>{r.line}</em></span>
              <i>Read more</i>
            </a>
          ))}
        </div>
      </div>
      <Stories stories={experience} section="experience" ui={ui} page={page} />
    </Section>
  );
}

/* [skill, the story that shows it] */
const SKILLS: [string, [string, string?][]][] = [
  ['Languages', [['Java'], ['Python', 'kairos'], ['TypeScript', 'argus'], ['Kotlin', 'noxis'], ['SQL', 'slipring']]],
  ['Web', [['Next.js', 'itc'], ['React', 'itc'], ['Node.js', 'proofstamp'], ['Flask', 'aquaspatial'], ['Access control', 'twilio']]],
  ['AI', [['LLM agents', 'argus'], ['Retrieval (RAG)', 'kairos'], ['PyTorch', 'sprout'], ['TensorFlow Lite', 'noxis'], ['XGBoost', 'aquaspatial']]],
  ['Data and cloud', [['PostgreSQL', 'slipring'], ['Firebase', 'twilio'], ['AWS', 'proofstamp'], ['Cloudflare', 'itc'], ['Docker', 'argus']]],
];

export function Skills() {
  return (
    <Section id="skills" name="Skills">
      <div className="gist">
        <h2>Skills</h2>
        <p className="sub">Each skill leads to a project where I used it.</p>
        <div className="four">
          {SKILLS.map(([group, list]) => (
            <div key={group}>
              <h3>{group}</h3>
              <ul>
                {list.map(([skill, story]) => (
                  <li key={skill}>{story ? <a href={'#' + story}>{skill}</a> : <span>{skill}</span>}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </Section>
  );
}

export function About({ ui, page }: Props) {
  return (
    <Section id="about" name="About" reading={open(about, ui.shown)}>
      <div className="gist" hidden={open(about, ui.shown)}>
        <h2>About me</h2>
        <div className="two">
          <div className="prose">
            <p className="lead">I like to own a thing from end to end: talk to the people who need it, build it, and stay until it works for them.</p>
            <p>I specialise in cyber security at VIT, so I look for the way a system fails before I call it finished. I lead development at IEEE VIT, and I have taught more than 180 students about blockchain.</p>
          </div>
          <div className="list">
            <a href="#leadership"><b>Leadership</b><em>IEEE VIT, the Student Council and Makeathon 27</em><i>Read more</i></a>
            <a href="#awards"><b>Awards</b><em>One 1st Prize and three 3rd Prizes</em><i>Read more</i></a>
            <a href="#education"><b>Education</b><em>VIT Vellore, 9.17 CGPA</em><i>Read more</i></a>
          </div>
        </div>
      </div>
      <Stories stories={about} section="about" ui={ui} page={page} />
    </Section>
  );
}

function CopyEmail() {
  const [label, setLabel] = useState('Copy email');
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = async () => {
    let ok = false;
    try {
      await navigator.clipboard.writeText(EMAIL);
      ok = true;
    } catch {
      const r = document.createRange();
      r.selectNodeContents(document.querySelector('.mail a')!);
      const s = getSelection()!;
      s.removeAllRanges();
      s.addRange(r);
      try {
        ok = document.execCommand('copy');
      } catch {
        /* the address stays selected */
      }
    }
    const said = ok ? 'Copied' : 'Selected, press Ctrl+C';
    setLabel(said);
    document.getElementById('say')!.textContent = said;
    timer.current = window.setTimeout(() => setLabel('Copy email'), 2200);
  };
  return (
    <button id="copy" type="button" onClick={copy}>{label}</button>
  );
}

export function Contact() {
  return (
    <Section id="contact" name="Contact">
      <div className="gist">
        <h2>Say hello</h2>
        <p className="intro">I am looking for roles in software development and applied AI and ML, remote or anywhere in India.</p>
        <p className="mail"><a href={'mailto:' + EMAIL}>{EMAIL}</a></p>
        <p className="go">
          <CopyEmail />
          <a href="https://linkedin.com/in/starritvheadki">LinkedIn</a>
          <a href={GITHUB}>GitHub</a>
          <a href="#resume">Resume</a>
        </p>
      </div>
    </Section>
  );
}
