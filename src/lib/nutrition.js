// ─── Food catalogue ───────────────────────────────────────────────────────────
export const FOOD_DATA = [
  // A – Carbs
  { id: "a1", cat: "A", nameKey: "food_legumes", kcalPer100: 310, protPer100: 20, maxGrams: 75, unit: "g" },
  { id: "a2", cat: "A", nameKey: "food_whole_grain_flour", kcalPer100: 320, protPer100: 12.5, maxGrams: 75, unit: "g" },
  { id: "a3", cat: "A", nameKey: "food_corn_fresh", kcalPer100: 321, protPer100: 3.3, maxGrams: 280, unit: "g" },
  { id: "a4", cat: "A", nameKey: "food_lavash_bread", kcalPer100: 240, protPer100: 8, maxGrams: 100, unit: "g" },
  { id: "a5", cat: "A", nameKey: "food_pasta", kcalPer100: 238, protPer100: 8.4, maxGrams: 70, unit: "g" },
  { id: "a6", cat: "A", nameKey: "food_brown_rice", kcalPer100: 330, protPer100: 7.5, maxGrams: 75, unit: "g" },
  { id: "a7", cat: "A", nameKey: "food_whole_grain_bread", kcalPer100: 250, protPer100: 8.9, maxGrams: 95, unit: "g" },
  { id: "a8", cat: "A", nameKey: "food_crackers", kcalPer100: 320, protPer100: 10, maxGrams: 75, unit: "g" },
  { id: "a9", cat: "A", nameKey: "food_potatoes", kcalPer100: 77, protPer100: 0.2, maxGrams: 310, unit: "g" },
  // B – Protein
  { id: "b1", cat: "B", nameKey: "food_chicken_turkey", kcalPer100: 402, protPer100: 80.3, maxGrams: 355, unit: "g" },
  { id: "b2", cat: "B", nameKey: "food_seafood", kcalPer100: 400, protPer100: 80, maxGrams: 400, unit: "g" },
  { id: "b3", cat: "B", nameKey: "food_liver", kcalPer100: 403, protPer100: 53.3, maxGrams: 310, unit: "g" },
  { id: "b4", cat: "B", nameKey: "food_fish_high_fat", kcalPer100: 400, protPer100: 42.3, maxGrams: 235, unit: "g" },
  { id: "b5", cat: "B", nameKey: "food_fish_low_fat", kcalPer100: 403, protPer100: 73, maxGrams: 365, unit: "g" },
  { id: "b6", cat: "B", nameKey: "food_veal", kcalPer100: 400, protPer100: 47, maxGrams: 235, unit: "g" },
  { id: "b7", cat: "B", nameKey: "food_eggs", kcalPer100: 313, protPer100: 25.1, maxGrams: 4, unit: "pcs" },
  // V – Vegetables
  { id: "v1", cat: "V", nameKey: "food_mushrooms", kcalPer100: 120, protPer100: 21, maxGrams: 600, unit: "g" },
  { id: "v2", cat: "V", nameKey: "food_fresh_vegetables", kcalPer100: 120, protPer100: 9, maxGrams: 600, unit: "g" },
  // G – Fats / condiments
  { id: "g1", cat: "G", nameKey: "food_avocado", kcalPer100: 128, protPer100: 1.6, maxGrams: 80, unit: "g" },
  { id: "g2", cat: "G", nameKey: "food_oil", kcalPer100: 135, protPer100: 0, maxGrams: 15, unit: "g" },
  { id: "g3", cat: "G", nameKey: "food_mustard", kcalPer100: 127, protPer100: 1.1, maxGrams: 110, unit: "g" },
  { id: "g4", cat: "G", nameKey: "food_ketchup", kcalPer100: 133, protPer100: 1.3, maxGrams: 130, unit: "g" },
  { id: "g5", cat: "G", nameKey: "food_mayonnaise", kcalPer100: 120, protPer100: 0.3, maxGrams: 20, unit: "g" },
  { id: "g6", cat: "G", nameKey: "food_sauce", kcalPer100: 65, protPer100: 3.6, maxGrams: 100, unit: "g" },
  { id: "g7", cat: "G", nameKey: "food_olives", kcalPer100: 115, protPer100: 1, maxGrams: 110, unit: "g" },
  // D – Dairy
  { id: "d1", cat: "D", nameKey: "food_kefir", kcalPer100: 151, protPer100: 10.3, maxGrams: 240, unit: "g" },
  { id: "d2", cat: "D", nameKey: "food_milk", kcalPer100: 156, protPer100: 10.4, maxGrams: 340, unit: "g" },
  { id: "d3", cat: "D", nameKey: "food_yogurt", kcalPer100: 155, protPer100: 10.9, maxGrams: 340, unit: "g" },
  { id: "d4", cat: "D", nameKey: "food_cottage_cheese", kcalPer100: 168, protPer100: 23, maxGrams: 210, unit: "g" },
  { id: "d5", cat: "D", nameKey: "food_cheese_curds", kcalPer100: 175, protPer100: 10, maxGrams: 50, unit: "g" },
  { id: "d6", cat: "D", nameKey: "food_sour_cream", kcalPer100: 198, protPer100: 8.4, maxGrams: 105, unit: "g" },
  // E – Fruits (high sugar)
  { id: "e1", cat: "E", nameKey: "food_fruits_high_sugar", kcalPer100: 200, protPer100: 2.1, maxGrams: 210, unit: "g" },
  { id: "e2", cat: "E", nameKey: "food_fruits_berries", kcalPer100: 200, protPer100: 4.7, maxGrams: 400, unit: "g" },
  // N – Nuts
  { id: "n1", cat: "N", nameKey: "food_nuts", kcalPer100: 60, protPer100: 2.6, maxGrams: 10, unit: "g" },
  // J – Junk / anything
  { id: "j1", cat: "J", nameKey: "food_junk", kcalPer100: 425, protPer100: 4.3, maxGrams: 85, unit: "g" },
  { id: "j2", cat: "J", nameKey: "food_beer", kcalPer100: 103, protPer100: 0, maxGrams: 240, unit: "g" },
  { id: "j3", cat: "J", nameKey: "food_dry_wine", kcalPer100: 164, protPer100: 0, maxGrams: 150, unit: "g" },
  { id: "j4", cat: "J", nameKey: "food_strong_alcohol", kcalPer100: 110, protPer100: 0, maxGrams: 50, unit: "g" },
];

export function calcKcal(item, grams) {
  return Math.round((item.kcalPer100 * grams) / 100);
}
export function calcProt(item, grams) {
  return +((item.protPer100 * grams) / 100).toFixed(1);
}

export function nutritionTotals(consumed) {
  const logged = FOOD_DATA.filter(({ id }) => consumed[id] > 0);
  return {
    calories_consumed: logged.reduce((total, item) => total + calcKcal(item, consumed[item.id]), 0),
    protein_consumed: logged.reduce((total, item) => total + calcProt(item, consumed[item.id]), 0),
    meals_count: logged.length,
  };
}
