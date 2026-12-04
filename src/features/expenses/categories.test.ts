import { categorySlices, TransactionCategory } from './categories';

describe('categorySlices', () => {
  it('keeps the API order (largest first) and labels each category', () => {
    const slices = categorySlices(
      [
        { category: TransactionCategory.FoodAndDrink, amount: 120, expenseCount: 2 },
        { category: TransactionCategory.Transport, amount: 40, expenseCount: 1 },
      ],
      category => `label-${category}`,
      6,
    );

    expect(slices.map(s => [s.label, s.value, s.colorIndex])).toEqual([
      ['label-1', 120, 0],
      ['label-3', 40, 1],
    ]);
  });

  it('greys out categories past the palette', () => {
    const many = Array.from({ length: 3 }, (_, i) => ({ category: i as TransactionCategory, amount: 10 - i, expenseCount: 1 }));

    expect(categorySlices(many, String, 2).map(s => s.colorIndex)).toEqual([0, 1, null]);
  });
});
