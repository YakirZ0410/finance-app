type Category = {
  id: string;
  name: string;
  type: "income" | "expense";
};

const categoryKeywordGroups = [
  {
    categoryAliases: ["מזון", "אוכל", "סופר", "קניות לבית", "מסעדות", "מסעדה"],
    keywords: [
      "רמי לוי",
      "שופרסל",
      "ויקטורי",
      "יוחננוף",
      "טיב טעם",
      "אושר עד",
      "סופר",
      "מכולת",
      "מסעדה",
      "מסעדות",
      "אוכל",
      "קפה",
      "וולט",
      "תן ביס",
      "pizza",
      "burger",
    ],
  },
  {
    categoryAliases: ["תחבורה", "נסיעות", "חניה"],
    keywords: [
      "רכבת",
      "רב קו",
      "אוטובוס",
      "מונית",
      "חניה",
      "כביש 6",
      "gett",
      "uber",
    ],
  },
  {
    categoryAliases: ["רכב", "תחבורה"],
    keywords: [
      "רכב",
      "אוטו",
      "דלק",
      "פז",
      "סונול",
      "דור אלון",
      "yellow",
      "פנצ'ר",
      "פנצר",
      "מוסך",
      "טסט",
      "שטיפת רכב",
      "צמיג",
      "גרר",
      "תיקון רכב",
      "תיקון לרכב",
      "ביטוח רכב",
      "ביטוח חובה",
      "ביטוח מקיף",
      "טיפול לרכב",
      "טיפול 10,000",
      "טיפול 15000",
    ],
  },
  {
    categoryAliases: ["בריאות", "רפואה", "פארם", "בית מרקחת"],
    keywords: [
      "סופר פארם",
      "be",
      "בית מרקחת",
      "רופא",
      "מרפאה",
      "בריאות",
      "קופת חולים",
      "מכבי",
      "כללית",
      "מאוחדת",
      "לאומית",
      "pharm",
    ],
  },
  {
    categoryAliases: ["ביטוחים", "ביטוח"],
    keywords: [
      "ביטוח",
      "מנורה",
      "הראל",
      "מגדל",
      "הפניקס",
      "כלל",
      "aig",
      "ביטוח דירה",
      "ביטוח בריאות",
      "ביטוח חיים",
    ],
  },
  {
    categoryAliases: ["תקשורת", "אינטרנט", "סלולר", "טלפון"],
    keywords: [
      "פלאפון",
      "סלקום",
      "פרטנר",
      "הוט",
      "יס",
      "בזק",
      "גולן",
      "wecom",
      "019",
      "אינטרנט",
      "סלולר",
      "כבלים",
    ],
  },
  {
    categoryAliases: ["דיור", "בית", "שכירות"],
    keywords: ["שכר דירה", "שכירות", "שכד"],
  },
  {
    categoryAliases: ["חשבונות", "דיור", "בית"],
    keywords: [
      "ארנונה",
      "ועד בית",
      "חשמל",
      "חשבון חשמל",
      "מים",
      "חשבון מים",
      "גז",
      "חשבון גז",
      "עירייה",
      "כבלים",
    ],
  },
  {
    categoryAliases: ["קניות לבית", "בית", "דיור", "אחר"],
    keywords: [
      "ספה",
      "סלון",
      "ארון",
      "מיטה",
      "מזרן",
      "שולחן",
      "כיסא",
      "כסא",
      "שידה",
      "מדף",
      "וילון",
      "שטיח",
      "מנורה",
      "טלוויזיה",
      "טלויזיה",
      "tv",
      "מסך",
      "שואב אבק",
      "מאוורר",
      "מיקרוגל",
      "טוסטר",
      "קומקום",
      "אחסון",
      "קופסאות אחסון",
      "קופסת אחסון",
      "קופסאות",
      "מצעים",
      "שמיכה",
      "שמיכות",
      "כרית",
      "כריות",
      "סדין",
      "סדינים",
      "מגבת",
      "מגבות",
      "כלי מטבח",
      "מחבת",
      "סיר",
      "צלחות",
      "כוסות",
      "סכו\"ם",
      "סכום",
      "קערה",
      "קערות",
      "מטבח",
      "דוש",
      "מקלחת",
      "ראש מקלחת",
      "וילון אמבטיה",
      "אמבטיה",
      "מקלחון",
      "רהיט",
      "ריהוט",
      "איקאה",
      "home decor",
    ],
  },
  {
    categoryAliases: ["פנאי", "בילוי", "בידור", "תרבות"],
    keywords: ["סרט", "קולנוע", "נטפליקס", "spotify", "בילוי", "פנאי", "מופע"],
  },
  {
    categoryAliases: ["מתנות", "משפחה", "פנאי", "אחר"],
    keywords: ["חתונה", "בר מצווה", "בת מצווה", "אירוע", "אירועים", "ברית", "חינה"],
  },
  {
    categoryAliases: ["מתנות", "משפחה", "פנאי", "אחר"],
    keywords: [
      "מתנה",
      "מתנה לחתונה",
      "צ'ק",
      "צק",
      "צ'ק לחתונה",
      "צ'ק לאירוע",
      "חתן וכלה",
      "יום הולדת",
      "gift",
    ],
  },
  {
    categoryAliases: ["משכורת", "שכר", "הכנסה", "עבודה"],
    keywords: ["משכורת", "שכר", "salary", "payroll", "עבודה", "החזר"],
  },
] as const;

function normalizeText(value: string) {
  return value
    .toLowerCase()
    .replace(/["'`]/g, "")
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function getTextTokens(value: string) {
  return normalizeText(value)
    .split(" ")
    .filter((token) => token.length >= 2);
}

function scoreAliasMatch(categoryName: string, aliases: readonly string[]) {
  const normalizedCategoryName = normalizeText(categoryName);
  const categoryTokens = getTextTokens(categoryName);

  return aliases.reduce((bestScore, alias) => {
    const normalizedAlias = normalizeText(alias);
    const aliasTokens = getTextTokens(alias);
    let score = 0;

    if (normalizedCategoryName.includes(normalizedAlias)) {
      score += 4;
    }

    score += aliasTokens.reduce((total, token) => {
      return categoryTokens.includes(token) || normalizedCategoryName.includes(token)
        ? total + 1
        : total;
    }, 0);

    return Math.max(bestScore, score);
  }, 0);
}

function scoreTitleAgainstTerms(title: string, terms: readonly string[]) {
  const normalizedTitle = normalizeText(title);
  const titleTokens = getTextTokens(title);

  return terms.reduce((bestScore, term) => {
    const normalizedTerm = normalizeText(term);
    const termTokens = getTextTokens(term);
    let score = 0;

    if (normalizedTitle.includes(normalizedTerm)) {
      score += 5;
    }

    score += termTokens.reduce((total, token) => {
      return titleTokens.includes(token) || normalizedTitle.includes(token)
        ? total + 1
        : total;
    }, 0);

    return Math.max(bestScore, score);
  }, 0);
}

function findBestCategoryByAliases(categories: Category[], aliases: readonly string[]) {
  for (const alias of aliases) {
    const matches = categories
      .map((category) => ({
        category,
        score: scoreAliasMatch(category.name, [alias]),
      }))
      .filter((item) => item.score > 0)
      .sort((first, second) => second.score - first.score);

    if (matches.length > 0) {
      return matches[0].category;
    }
  }

  return undefined;
}

export function getSuggestedCategory(
  title: string,
  categories: Category[]
): { category: Category; reason: string } | null {
  const normalizedTitle = normalizeText(title);

  if (!normalizedTitle) {
    return null;
  }

  for (const group of categoryKeywordGroups) {
    const matchedKeyword = group.keywords.find((keyword) =>
      normalizedTitle.includes(normalizeText(keyword))
    );

    if (!matchedKeyword) {
      continue;
    }

    const matchedCategory = findBestCategoryByAliases(categories, group.categoryAliases);

    if (matchedCategory) {
      return {
        category: matchedCategory,
        reason: `זוהתה התאמה לפי "${matchedKeyword}"`,
      };
    }
  }

  const semanticMatches = categoryKeywordGroups
    .map((group) => {
      const category = findBestCategoryByAliases(categories, group.categoryAliases);

      if (!category) {
        return null;
      }

      const score = scoreTitleAgainstTerms(title, [
        ...group.categoryAliases,
        ...group.keywords,
      ]);

      if (score <= 0) {
        return null;
      }

      return { category, score };
    })
    .filter((item): item is { category: Category; score: number } => item !== null)
    .sort((first, second) => second.score - first.score);

  if (semanticMatches.length > 0 && semanticMatches[0].score >= 2) {
    return {
      category: semanticMatches[0].category,
      reason: "זוהתה התאמה חכמה לפי פירוט הפעולה",
    };
  }

  const titleTokens = normalizedTitle.split(" ").filter((token) => token.length >= 2);
  const scoredCategories = categories
    .map((category) => {
      const normalizedCategory = normalizeText(category.name);
      const score = titleTokens.reduce((total, token) => {
        return normalizedCategory.includes(token) ? total + 1 : total;
      }, 0);

      return { category, score };
    })
    .filter((item) => item.score > 0)
    .sort((first, second) => second.score - first.score);

  if (scoredCategories.length === 0) {
    return null;
  }

  return {
    category: scoredCategories[0].category,
    reason: "זוהתה התאמה לפי שם הקטגוריה",
  };
}
