import { useEffect, useRef, useState } from 'preact/hooks';
import type { Character } from '../../character/model';
import { builtIn } from '../../content';
import { copyOf, newHomebrew, type Homebrew } from '../../homebrew/model';
import { subclassesOf, usersOf } from '../../homebrew/uses';
import type { ContentItem } from '../../rules/types';
import { requestPersistence, type Loaded } from '../../storage/db';
import { CouldNotOpen, LoadFailed } from '../Alerts';
import { SOURCES } from '../ContentSelect';
import { Dialog } from '../Dialog';
import { displayName, homebrewName, KIND_NAMES, lastChanged } from '../format';
import { heldHomebrew, homebrewKeeper } from '../heldHomebrew';
import { postHomebrew } from '../postCopy';
import { ScreenHeading } from '../ScreenHeading';
import { loadLatest } from '../unsaved';
import { useOnReturn } from '../useOnReturn';
import { editHref, guideHref, ROLL_HREF } from '../useRoute';
import { BelongsTo } from './missingClass';

/** Every kind, with what it is and what is built in. */
const KINDS = [
  { kind: 'species', title: 'Species', about: 'What you are, like an Elf or a Dwarf.', included: builtIn.species },
  { kind: 'background', title: 'Backgrounds', about: 'What you did before, like a Soldier.', included: builtIn.backgrounds },
  { kind: 'class', title: 'Classes', about: 'What you do, like a Wizard or a Rogue.', included: builtIn.classes },
  { kind: 'subclass', title: 'Subclasses', about: 'Your own kind of a class, like a Thief is a kind of Rogue.', included: builtIn.subclasses },
] satisfies { kind: Homebrew['kind']; title: string; about: string; included: ContentItem[] }[];
type Kind = (typeof KINDS)[number];

/** All of his homebrew, and the ways to make more. */
export function HomebrewScreen() {
  const [loaded, setLoaded] = useState<Loaded | 'loading' | 'failed'>('loading');
  const [problem, setProblem] = useState<string | null>(null);
  const [copying, setCopying] = useState<Kind | null>(null);
  const [doomed, setDoomed] = useState<Doomed | null>(null);
  /** The item to move the focus to, or the kind if there is none. */
  const [focus, setFocus] = useState<string | null>(null);
  const leaving = useRef(false);

  const refresh = async (): Promise<Loaded> => {
    const latest = await loadLatest();
    setLoaded(latest);
    return latest;
  };
  const reload = () =>
    refresh().then(
      () => {},
      () => setLoaded('failed'),
    );
  useEffect(() => void reload(), []);
  useOnReturn(() => void refresh().catch(() => {}));

  useEffect(() => {
    if (!focus) return;
    document.getElementById(focus)?.focus();
    setFocus(null);
  }, [focus]);

  if (loaded === 'loading') return null;
  if (loaded === 'failed') {
    return (
      <div class="roll">
        <LoadFailed
          what="homebrew"
          onRetry={() => {
            setLoaded('loading');
            void reload();
          }}
        />
        <BackToRoll />
      </div>
    );
  }

  /** Saves new homebrew and opens it, in its form unless told otherwise. */
  const open = async (make: () => Homebrew, href = editHref) => {
    if (leaving.current) return;
    leaving.current = true;
    void requestPersistence();
    const h = make();
    // If this fails, the form says so.
    await homebrewKeeper.keep(h).catch(() => {});
    location.hash = href(h.id);
  };
  /** As it is now, or as it was last read if the database can't be read. */
  const latestOf = async (listed: Homebrew) => {
    setProblem(null);
    const latest = await refresh().catch(() => null);
    const item = (latest?.homebrew ?? heldHomebrew().items).find((h) => h.id === listed.id);
    if (!item) setProblem(`${homebrewName(listed)} isn't here any more. Nothing was changed.`);
    return { item, homebrew: latest?.homebrew ?? heldHomebrew().items, characters: (latest ?? loaded).characters };
  };
  const post = async (listed: Homebrew) => {
    const { item } = await latestOf(listed);
    if (item) setProblem(postHomebrew(item));
  };
  const askToDelete = async (listed: Homebrew) => {
    const { item, homebrew, characters } = await latestOf(listed);
    if (item) setDoomed({ item, users: usersOf(item.id, characters), subclasses: subclassesOf(item.id, homebrew) });
  };
  const remove = async (h: Homebrew) => {
    const same = loaded.homebrew.filter(({ kind }) => kind === h.kind);
    const next = same[same.findIndex(({ id }) => id === h.id) + 1];
    try {
      await homebrewKeeper.strike(h.id);
    } catch {
      return setProblem(`${homebrewName(h)} couldn't be deleted. Nothing was changed.`);
    }
    await reload();
    setFocus(next ? openId(next.id) : makeId(h.kind));
  };

  return (
    <div class="roll">
      <ScreenHeading>Homebrew</ScreenHeading>
      <p class="note">
        Things you have made up yourself. They work on a sheet just like the ones that are included.
      </p>
      <BackToRoll />
      {problem && (
        <p class="alert" role="alert">
          {problem}
        </p>
      )}
      {loaded.unreadableHomebrew.length > 0 && (
        <CouldNotOpen records={loaded.unreadableHomebrew} one="homebrew item" many="homebrew items" />
      )}
      {KINDS.map((k) => (
        <section class="homebrew-kind" key={k.kind} aria-labelledby={`kind-${k.kind}`}>
          <h2 id={`kind-${k.kind}`}>{k.title}</h2>
          <p class="note">{k.about}</p>
          {k.kind === 'species' || k.kind === 'background' ? (
            <WaysToStart
              kind={k.kind}
              ways={[
                {
                  name: 'Show me how',
                  about: 'Answer a few questions. Good for your first one.',
                  start: () => void open(() => newHomebrew(k.kind), guideHref),
                },
                { name: 'Copy one to change', about: COPY_ABOUT[k.kind], start: () => setCopying(k) },
                {
                  name: 'Start with a blank form',
                  about: 'For when you know what you want.',
                  start: () => void open(() => newHomebrew(k.kind)),
                },
              ]}
            />
          ) : (
            <div class="toolbar">
              <button id={makeId(k.kind)} type="button" class="primary" onClick={() => open(() => newHomebrew(k.kind))}>
                Make a new {k.kind}
              </button>
              <button type="button" onClick={() => setCopying(k)}>
                Copy one to change <span class="visually-hidden">({k.kind})</span>
              </button>
            </div>
          )}
          <ul class="entries">
            {loaded.homebrew
              .filter((h) => h.kind === k.kind)
              .map((h) => (
                <li key={h.id} class="panel" aria-labelledby={`name-${h.id}`}>
                  <h3 id={`name-${h.id}`}>{homebrewName(h)}</h3>
                  {h.kind === 'subclass' && <BelongsTo classId={h.item.classId} />}
                  <p class="note">Last changed {lastChanged(h)}</p>
                  <div class="toolbar">
                    <a id={openId(h.id)} class="button primary" href={editHref(h.id)}>
                      Open
                    </a>
                    <button type="button" onClick={() => post(h)}>
                      Post a copy (backup)
                    </button>
                    <button type="button" class="danger" onClick={() => askToDelete(h)}>
                      Delete
                    </button>
                  </div>
                </li>
              ))}
          </ul>
        </section>
      ))}
      {copying && (
        <CopyDialog
          kind={copying}
          homebrew={loaded.homebrew}
          onClose={() => setCopying(null)}
          onCopy={(item) => open(() => copyOf(copying.kind, item))}
        />
      )}
      {doomed && (
        <Dialog
          title={deleteQuestion(doomed)}
          onClose={() => setDoomed(null)}
          buttons={(close) => (
            <>
              <button type="button" onClick={close}>
                Cancel
              </button>
              <button
                type="button"
                class="danger"
                onClick={() => {
                  void remove(doomed.item);
                  close();
                }}
              >
                Delete
              </button>
            </>
          )}
        />
      )}
    </div>
  );
}

const COPY_ABOUT = {
  species: 'Start from a Dwarf, an Elf or another one.',
  background: 'Start from a Sage, a Soldier or another one.',
};

interface Way {
  name: string;
  about: string;
  start(): void;
}

/** How to begin one of a kind, each with who it is for. The first is for someone new. */
function WaysToStart({ kind, ways }: { kind: keyof typeof COPY_ABOUT; ways: Way[] }) {
  return (
    <div class="ways">
      {ways.map(({ name, about, start }, i) => (
        <button
          type="button"
          key={name}
          id={i === 0 ? makeId(kind) : undefined}
          class={i === 0 ? 'row primary' : 'row'}
          // For screen readers, as the same name is under each kind.
          aria-label={kind === 'species' && i !== 1 ? name : `${name} (${kind})`}
          aria-describedby={`way-${kind}-${i}`}
          onClick={start}
        >
          <span>
            {name}
            <small id={`way-${kind}-${i}`}>{about}</small>
          </span>
        </button>
      ))}
    </div>
  );
}

const openId = (id: string) => `open-${id}`;
const makeId = (kind: Homebrew['kind']) => `make-${kind}`;

const BackToRoll = () => (
  <p>
    <a class="button" href={ROLL_HREF}>
      Back to the roll
    </a>
  </p>
);

/** What he is asked about before it is deleted, and what depends on it. */
interface Doomed {
  item: Homebrew;
  users: Character[];
  subclasses: Homebrew[];
}

function deleteQuestion({ item: h, users, subclasses }: Doomed): string {
  const n = users.length;
  const used =
    n === 0
      ? ''
      : ` ${n === 1 ? '1 character uses' : `${n} characters use`} it: ${users.map(displayName).join(', ')}. They will keep their other choices.`;
  const some = subclasses.length;
  const belong =
    some === 0
      ? ''
      : ` ${some === 1 ? '1 subclass belongs' : `${some} subclasses belong`} to it: ${subclasses.map(homebrewName).join(', ')}. ${some === 1 ? 'It stays' : 'They stay'}, but will need another class.`;
  return `Delete ${homebrewName(h)}?${used}${belong} This can't be undone unless you have a backup.`;
}

function CopyDialog(p: { kind: Kind; homebrew: Homebrew[]; onClose(): void; onCopy(item: ContentItem): void }) {
  const { kind, included } = p.kind;
  const homebrew = p.homebrew.filter((h) => h.kind === kind);
  const items: Record<ContentItem['source'], { item: ContentItem; name: string }[]> = {
    srd: included.map((item) => ({ item, name: item.name })),
    homebrew: homebrew.map((h) => ({ item: h.item, name: homebrewName(h) })),
  };
  return (
    <Dialog
      title={`Which ${KIND_NAMES[kind].toLowerCase()} do you want to copy?`}
      onClose={p.onClose}
      buttons={(close) => (
        <button type="button" onClick={close}>
          Cancel
        </button>
      )}
    >
      <p>The one you copy stays as it is.</p>
      {SOURCES.filter(([source]) => items[source].length > 0).map(([source, words]) => (
        <section class="copy-group" key={source} aria-labelledby={`copy-${source}`}>
          <h3 id={`copy-${source}`}>{words}</h3>
          <ul class="rows">
            {items[source].map(({ item, name }) => (
              <li key={item.id}>
                <button type="button" class="row" onClick={() => p.onCopy(item)}>
                  {name}
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </Dialog>
  );
}
