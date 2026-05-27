import type {
  ChipotleClaim,
  ChipotleSalsa,
  ChipotleTopping,
  chipotleMenu as ChipotleMenu,
} from "@food-id/shared";

interface Props {
  menu: typeof ChipotleMenu;
  claim: ChipotleClaim;
  onChange: (claim: ChipotleClaim) => void;
}

export function ClaimPicker({ menu, claim, onChange }: Props) {
  function toggle<T extends string>(list: readonly T[], value: T): T[] {
    return list.includes(value)
      ? list.filter((v) => v !== value)
      : [...list, value];
  }

  return (
    <section>
      <h2>What did you order?</h2>

      <div className="field">
        <label htmlFor="entree">Entrée</label>
        <select
          id="entree"
          value={claim.entree}
          onChange={(e) =>
            onChange({ ...claim, entree: e.target.value as typeof claim.entree })
          }
        >
          {menu.entrees.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="protein">Protein</label>
        <select
          id="protein"
          value={claim.protein}
          onChange={(e) =>
            onChange({ ...claim, protein: e.target.value as typeof claim.protein })
          }
        >
          {menu.proteins.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="rice">Rice</label>
        <select
          id="rice"
          value={claim.rice}
          onChange={(e) =>
            onChange({ ...claim, rice: e.target.value as typeof claim.rice })
          }
        >
          {menu.rice.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label htmlFor="beans">Beans</label>
        <select
          id="beans"
          value={claim.beans}
          onChange={(e) =>
            onChange({ ...claim, beans: e.target.value as typeof claim.beans })
          }
        >
          {menu.beans.map((v) => (
            <option key={v} value={v}>
              {v}
            </option>
          ))}
        </select>
      </div>

      <div className="field">
        <label>Salsas</label>
        <div className="chips">
          {menu.salsas.map((v) => (
            <button
              key={v}
              type="button"
              className="chip"
              aria-pressed={claim.salsas.includes(v)}
              onClick={() =>
                onChange({
                  ...claim,
                  salsas: toggle<ChipotleSalsa>(claim.salsas, v),
                })
              }
            >
              {v}
            </button>
          ))}
        </div>
      </div>

      <div className="field">
        <label>Toppings</label>
        <div className="chips">
          {menu.toppings.map((v) => (
            <button
              key={v}
              type="button"
              className="chip"
              aria-pressed={claim.toppings.includes(v)}
              onClick={() =>
                onChange({
                  ...claim,
                  toppings: toggle<ChipotleTopping>(claim.toppings, v),
                })
              }
            >
              {v}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
