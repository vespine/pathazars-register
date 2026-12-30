#!/usr/bin/env python3
"""Makes the tables in src/monsters/byDanger.ts out of the monsters in SRD 5.2.1.

Kept for the record: the app never runs it, and the PDF is not in the repo.

    python3 scripts/monster-table.py SRD.pdf            the tables, as TypeScript
    python3 scripts/monster-table.py SRD.pdf --each     what was read of every monster

Needs pdftotext (poppler). For each monster:

- A usual hit is the average damage, all kinds together, of an attack that hits. If Multiattack makes several
  different attacks, it is the mean of those, and where there is a choice, the one that hurts most. Without
  Multiattack it is the action with an attack roll that hurts most.
- The number of attacks counts attack rolls only, not what else Multiattack uses.
- An attack that does no damage, as when it only grabs, counts for neither.
- The bonus to hit is the highest of its actions with an attack roll, and the save DC the highest that it asks for.

Monsters without an attack roll or a save count for nothing in that column. Each rating uses its own monsters only.

More danger never means weaker, though in the rules it sometimes does. So where the middle values fall from one
rating to the next, those ratings share their mean, weighted by how many monsters each has (isotonic regression).
A rating with no monsters has its lowest, middle and highest by even steps between the nearest ratings that have
some. The lowest and highest are otherwise the real ones, moved only where the middle would be outside them.
Everything is rounded down, as the rules do, and the middle values only after all this. Only the middle number of
attacks goes to the nearest: rounded down, most dangers would have 2 where the rules mostly have 3.
"""

import math
import re
import statistics
import subprocess
import sys
from fractions import Fraction

PAGES = range(258, 365)
MONSTERS = 330
DANGERS = ['0', '1/8', '1/4', '1/2', *map(str, range(1, 31))]
TYPES = ['Aberration', 'Beast', 'Celestial', 'Construct', 'Dragon', 'Elemental', 'Fey', 'Fiend', 'Giant',
         'Humanoid', 'Monstrosity', 'Ooze', 'Plant', 'Undead']
ABILITIES = ['Str', 'Dex', 'Con', 'Int', 'Wis', 'Cha']
COLUMNS = ['armorClass', 'hitPoints', 'toHit', 'dc', 'damage', 'attacks']
NUMBER_WORDS = {'one': 1, 'two': 2, 'three': 3, 'four': 4, 'five': 5, 'six': 6}

HEAD = re.compile(
    r'^ *((?:Tiny|Small|Medium|Large|Huge|Gargantuan)[^\n,]*?(' + '|'.join(TYPES) + r')[^\n]*,[^\n]*)$', re.M)
SECTION = re.compile(r'^(Traits|Actions|Bonus Actions|Reactions|Legendary Actions)$', re.M)
DAMAGE = r'(\d+)(?: \([^)]*\))? (?:\w+ )?damage'


def read_text(pdf):
    """Every column of every page, in order, without the page numbers."""
    text = ''
    for page in PAGES:
        for left in (0, 297):
            text += subprocess.run(
                ['pdftotext', '-f', str(page), '-l', str(page), '-x', str(left), '-y', '0', '-W', '300', '-H', '745',
                 '-layout', pdf, '-'], capture_output=True, text=True, check=True).stdout + '\n'
    return text.replace('\f', '')


def flat(text):
    """On one line, with the words that were broken at the end of a line put together."""
    return re.sub(r'\s+', ' ', re.sub(r'(?<=[a-z])-\n\s*(?=[a-z])', '', text))


def hit_damage(text):
    """The average of all the damage that follows 'Hit:', but not of what is instead of it or only sometimes."""
    first = re.match(DAMAGE, text)
    if not first:
        return None
    # What is instead of it stands between dashes, or after "or".
    rest = re.sub(r'^—or [^—]*—', ' ', text[first.end():])
    total = int(first[1])
    while more := re.match(r',? plus ' + DAMAGE + r'(?! if )', rest):
        total += int(more[1])
        rest = rest[more.end():]
    return total


def attacks_in(actions):
    """Each action with an attack roll: its name, bonus to hit, damage, and whether it can be used freely."""
    found = {}
    for m in re.finditer(r"([A-Z][\w’' -]*?)(?: \(([^)]*)\))?\. (?:Melee or Ranged|Melee|Ranged) Attack Roll: \+(\d+)", actions):
        after = actions[m.end():]
        hit = re.search(r'Hit(?: or Miss)?: ', after)
        damage = hit_damage(after[hit.end():]) if hit else None
        limit = m[2] or ''
        found[m[1]] = (int(m[3]), damage or 0, not re.search(r'Recharge|/Day', limit))
    return found


def turn(name, actions, attacks):
    """The damage of each attack that it makes on its turn."""
    multi = re.search(r'Multiattack(?: \([^)]*\))?\. (.*?\.) (?=[A-Z][\w’\' -]*(?: \([^)]*\))?\. )', actions)
    if not multi:
        free = [damage for _, damage, freely in attacks.values() if freely and damage]
        return [max(free)] if free else []
    said = re.sub(r'It can replace.*', '', multi[1])
    # "The hydra has five heads."
    said = said.replace('as many Bite attacks as it has heads', 'five Bite attacks')
    best = []
    for way in re.split(r', or it makes ', said):
        made = []
        # "three attacks, using A or B in any combination", "two A or B attacks" and "one A attack"
        for m in re.finditer(
                r'\b(one|two|three|four|five|six)\b (?:other )?(?:attacks, using (.*?)(?: in any combination|\.)|(.*?) attacks?\b)', way):
            options = re.split(r', or |, | or | and ', m[2] or m[3])
            known = [attacks[o.strip()] for o in options if o.strip() in attacks]
            assert known, (name, m[0], list(attacks))
            made += [max(damage for _, damage, _ in known)] * NUMBER_WORDS[m[1]]
        if sum(made) > sum(best):
            best = made
    assert best, (name, said)
    return [damage for damage in best if damage]


def read_monsters(pdf):
    text = read_text(pdf)
    heads = list(HEAD.finditer(text))
    monsters = []
    for i, head in enumerate(heads):
        block = text[head.start():heads[i + 1].start() if i + 1 < len(heads) else len(text)]
        name = [line for line in text[:head.start()].split('\n') if line.strip()][-1].strip()
        parts = SECTION.split(block)
        sections = {title: flat(body) for title, body in zip(parts[1::2], parts[2::2])}
        attacks = attacks_in(sections.get('Actions', ''))
        made = turn(name, sections.get('Actions', ''), attacks)
        whole = flat(block)
        dcs = [int(n) for n in re.findall(r'(?:Saving Throw: DC|spell save DC) (\d+)', whole)]
        monsters.append({
            'name': name,
            'type': re.search('|'.join(TYPES), head[1])[0],
            'danger': re.search(r'\bCR ([\d/]+)', block)[1],
            'armorClass': int(re.search(r'\bAC (\d+)', block)[1]),
            'hitPoints': int(re.search(r'\bHP (\d+)', block)[1]),
            'scores': [int(re.search(rf'\b{a} *(\d+)', block)[1]) for a in ABILITIES],
            'toHit': max((bonus for bonus, _, _ in attacks.values()), default=None),
            'damage': Fraction(sum(made), len(made)) if made else None,
            'attacks': len(made) or None,
            'dc': max(dcs, default=None),
        })
    assert len(monsters) == MONSTERS, len(monsters)
    return monsters


def pooled(middles, weights):
    """The nearest values that never fall: those that do are put together, by their weighted mean."""
    pools = []
    for middle, weight in zip(middles, weights):
        pools.append((middle, weight, 1))
        while len(pools) > 1 and pools[-2][0] > pools[-1][0]:
            (a, m, i), (b, n, j) = pools[-2:]
            pools[-2:] = [((a * m + b * n) / (m + n), m + n, i + j)]
    return [value for value, _, count in pools for _ in range(count)]


def filled(known, at):
    """The value at this place, or by even steps between the nearest that are known."""
    if at in known:
        return known[at]
    before, after = max(k for k in known if k < at), min(k for k in known if k > at)
    return known[before] + (known[after] - known[before]) * Fraction(at - before, after - before)


def summary(monsters, column):
    """For each rating, the lowest, middle and highest."""
    values = {i: [Fraction(m[column]) for m in monsters if m['danger'] == danger and m[column] is not None]
              for i, danger in enumerate(DANGERS)}
    values = {i: v for i, v in values.items() if v}
    middles = pooled([statistics.median(v) for v in values.values()], [len(v) for v in values.values()])
    ends = [{i: f(v) for i, v in values.items()} for f in (min, max)]
    rows = []
    for i in range(len(DANGERS)):
        lowest, exact, highest = (filled(known, i) for known in (ends[0], dict(zip(values, middles)), ends[1]))
        lowest, highest = math.floor(lowest), math.floor(highest)
        middle = math.floor(exact + Fraction(1, 2) if column == 'attacks' else exact)
        rows.append([min(lowest, middle), middle, max(middle, highest)])
    return rows


def main():
    monsters = read_monsters(sys.argv[1])
    if '--each' in sys.argv:
        for m in monsters:
            print(m['danger'], m['name'], m['type'], *(f'{c}={float(m[c]) if isinstance(m[c], Fraction) else m[c]}' for c in COLUMNS), m['scores'], sep='; ')
        return
    print('// Lowest, middle and highest: ' + ', '.join(COLUMNS))
    columns = [summary(monsters, column) for column in COLUMNS]
    for i, danger in enumerate(DANGERS):
        count = sum(m['danger'] == danger for m in monsters)
        print(f"  '{danger}': [{', '.join(str(rows[i]) for rows in columns)}], // {count}")
    print()
    for kind in TYPES:
        scores = [m['scores'] for m in monsters if m['type'] == kind]
        middles = [math.floor(statistics.median(s[i] for s in scores)) for i in range(6)]
        print(f'  {kind}: {middles}, // {len(scores)}')


if __name__ == '__main__':
    main()
