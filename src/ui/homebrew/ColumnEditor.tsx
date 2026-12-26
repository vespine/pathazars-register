import type { Feature } from '../../rules/types';
import { LevelGrid, withLevel } from './AmountField';
import { Block, TextField } from './fields';

type Column = NonNullable<Feature['column']>;

/** A value that is shown beside the name of the feature, and changes with level. */
export function ColumnEditor(p: {
  id: string;
  column: Column;
  placeholder: string;
  onChange(c: Column): void;
  onRemove(): void;
}) {
  const { name, values } = p.column;
  return (
    <Block
      id={p.id}
      title="Something that grows with level"
      ask={Object.keys(values).length > 0}
      onRemove={p.onRemove}
    >
      <TextField
        label="What is it?"
        note="Such as “Extra damage”."
        placeholder={p.placeholder}
        value={name}
        onChange={(next) => p.onChange({ ...p.column, name: next })}
      />
      <LevelGrid>
        {(level) => (
          <TextField
            key={level}
            label={`Level ${level}`}
            value={values[level] ?? ''}
            onChange={(value) => p.onChange({ ...p.column, values: withLevel(values, level, value || undefined) })}
          />
        )}
      </LevelGrid>
    </Block>
  );
}
