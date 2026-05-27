export const chipotleMenu = {
  entrees: ["burrito", "bowl", "tacos", "salad", "quesadilla", "kids meal"],
  proteins: [
    "chicken",
    "steak",
    "barbacoa",
    "carnitas",
    "sofritas",
    "veggie (no protein)",
  ],
  rice: ["white rice", "brown rice", "no rice"],
  beans: ["black beans", "pinto beans", "no beans"],
  salsas: [
    "mild (tomato)",
    "medium (corn)",
    "hot (red chili)",
    "green (tomatillo)",
  ],
  toppings: [
    "fajita veggies",
    "cheese",
    "sour cream",
    "lettuce",
    "guacamole",
  ],
} as const;

export type ChipotleEntree = (typeof chipotleMenu.entrees)[number];
export type ChipotleProtein = (typeof chipotleMenu.proteins)[number];
export type ChipotleRice = (typeof chipotleMenu.rice)[number];
export type ChipotleBeans = (typeof chipotleMenu.beans)[number];
export type ChipotleSalsa = (typeof chipotleMenu.salsas)[number];
export type ChipotleTopping = (typeof chipotleMenu.toppings)[number];
