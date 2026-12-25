import { useCallback, useEffect, useState } from 'react';
import { flushSync } from 'react-dom';
import Header from './components/Header';
import Resume from './components/Resume';
import { About, Contact, Experience, Home, Skills, Work } from './components/Sections';
import { startPage, type Commit, type Page, type Ui } from './engine/page';

/* the names on the walls of the baori: a second way to what the Work section already links to */
const CARVED = ['ITC India', 'Argus', 'ProofStamp', 'Kairos', 'Noxis', 'Sprout', 'AquaSpatial'];

export default function App() {
  const [ui, setUi] = useState<Ui>({ shown: null, flat: false });
  const [page, setPage] = useState<Page | null>(null);
  const commit = useCallback<Commit>((change) => flushSync(() => setUi((u) => ({ ...u, ...change(u) }))), []);

  useEffect(() => {
    let started: Page | undefined;
    // a tick later: the engine renders synchronously, which React forbids inside an effect
    const t = setTimeout(() => setPage((started = startPage(commit))));
    return () => {
      clearTimeout(t);
      started?.destroy();
    };
  }, [commit]);

  const stories = { ui, page };
  return (
    <>
      <div id="still" aria-hidden="true">
        <div className="sky">
          {[0, 1, 2, 3, 4, 5].map((hour) => (
            <img key={hour} alt="" decoding="async" />
          ))}
        </div>
      </div>
      <div id="well" aria-hidden="true" />
      <div id="names" aria-hidden="true">
        {CARVED.map((name) => (
          <a key={name} href={name === 'ITC India' ? '#itc' : '#' + name.toLowerCase()} tabIndex={-1}>{name}</a>
        ))}
      </div>
      <Header ui={ui} page={page} />
      <main>
        <Home ui={ui} page={page} />
        <Work {...stories} />
        <Experience {...stories} />
        <Skills />
        <About {...stories} />
        <Contact />
      </main>
      <nav id="doors" aria-label="Where to go next">
        <a />
        <a />
        <a />
      </nav>
      <Resume />
      <p id="say" aria-live="polite" />
    </>
  );
}
