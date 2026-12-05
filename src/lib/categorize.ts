export type CategoryRule = {
  id: string;
  name: string;
  keywords: string;
};

export function matchCategory(vendor: string, categories: CategoryRule[]) {
  const haystack = vendor.toLowerCase();
  let best: { id: string; name: string; keyword: string } | null = null;
  const ordered = [...categories].sort((a, b) => a.name.localeCompare(b.name));
  for (const category of ordered) {
    if (category.name.toLowerCase() === "uncategorized") continue;
    const keywords = category.keywords
      .split(",")
      .map((keyword) => keyword.trim().toLowerCase())
      .filter((keyword) => keyword.length >= 2);
    for (const keyword of keywords) {
      if (!haystack.includes(keyword)) continue;
      const better =
        !best ||
        keyword.length > best.keyword.length ||
        (keyword.length === best.keyword.length && category.name.localeCompare(best.name) < 0);
      if (better) best = { id: category.id, name: category.name, keyword };
    }
  }
  return best;
}
