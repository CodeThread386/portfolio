/* read more: the headline numbers first, then the story beside the facts */
import { backLabel } from '../engine/page';
import type { Props } from './Header';
import type { Story } from '../content/stories';

interface StoryProps extends Props {
  stories: Story[];
  section: string;
}

export default function Stories({ stories, section, ui, page }: StoryProps) {
  return stories.map(({ id, title, one, numbers, parts, note, facts, wide }, n) => {
    const neighbour = (k: number) => stories[(n + k + stories.length) % stories.length].id;
    return (
      <article key={id} className={wide ? 'more wide' : 'more'} id={'d-' + id} hidden={ui.shown !== id}>
        <div className="hd">
          <div>
            <h2 tabIndex={-1}>{title}</h2>
            {one && <p className="one">{one}</p>}
          </div>
          <div className="btns">
            <button type="button" data-back aria-label={backLabel(section)} onClick={() => page?.closeStory()}>{backLabel(section)}</button>
            <button type="button" className="ar" data-open={neighbour(-1)} aria-label="Previous" onClick={() => page?.openStory(neighbour(-1))}>‹</button>
            <button type="button" className="ar" data-open={neighbour(1)} aria-label="Next" onClick={() => page?.openStory(neighbour(1))}>›</button>
          </div>
        </div>
        {wide}
        {numbers && (
          <dl className="key">
            {numbers.map(([value, meaning]) => (
              <div key={value}><dd>{value}</dd><dt>{meaning}</dt></div>
            ))}
          </dl>
        )}
        {parts && (
          <div className="tale">
            <div>
              {parts.map((p) => (
                <section key={p.t} className="bit"><h3>{p.t}</h3>{p.body}</section>
              ))}
            </div>
            <aside>
              <dl>
                {facts?.map(([name, value]) => (
                  <div key={name}><dt>{name}</dt><dd>{value}</dd></div>
                ))}
              </dl>
              {note && <section className="bit note"><h3>{note.t}</h3>{note.body}</section>}
            </aside>
          </div>
        )}
      </article>
    );
  });
}
