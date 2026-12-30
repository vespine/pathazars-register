import type { CreatureType, Monster } from '../../monsters/model';
import { FIGURES as PEOPLE } from '../home/figures';
import type { Figure } from '../home/Shadow';
import { MONSTER_FIGURES, type MonsterShadowId } from './figures';

/** The others have the one for something else, but for those that fly. */
const BY_TYPE: Partial<Record<CreatureType, MonsterShadowId>> = {
  Beast: 'beast', Monstrosity: 'beast', Construct: 'golem', Dragon: 'dragon', Giant: 'giant', Ooze: 'blob', Plant: 'plant', Undead: 'undead',
};

/** The shadow figure that suits its type. */
export function shadowOf({ type, speeds }: Pick<Monster, 'type' | 'speeds'>): Figure {
  if (type === 'Humanoid') return PEOPLE.traveller;
  const id = BY_TYPE[type] ?? 'other';
  return MONSTER_FIGURES[id === 'beast' && speeds.fly ? 'bird' : id];
}
