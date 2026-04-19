export type CreditCardProvider = {
  id: string;
  title: string;
  badge: string;
  description: string;
  nextStep: string;
};

export const creditCardProviders: CreditCardProvider[] = [
  {
    id: "isracard",
    title: "ישראכרט",
    badge: "פופולרי בישראל",
    description:
      "חיבור ראשוני לחברת ישראכרט דרך ספק צד ג' או Open Banking Partner כאשר יהיה חיבור אמיתי.",
    nextStep: "לאחר בחירה נבנה זרימת חיבור והרשאה ייעודית לישראכרט.",
  },
  {
    id: "max",
    title: "MAX",
    badge: "כרטיסי אשראי",
    description:
      "חיבור ראשוני ל-MAX דרך ספק חיצוני שינהל את תהליך ההרשאה והסנכרון.",
    nextStep: "לאחר בחירה נבנה זרימת callback והרשאה ל-MAX.",
  },
  {
    id: "cal",
    title: "כאל",
    badge: "כרטיסי אשראי",
    description:
      "חיבור ראשוני לכאל דרך ספק צד ג' בצורה מבודדת מהמערכת הקיימת.",
    nextStep: "לאחר בחירה נבנה חיבור אמיתי לכאל דרך הספק שנבחר.",
  },
  {
    id: "visa",
    title: "VISA",
    badge: "מותג כרטיס",
    description:
      "אפשרות כללית למשתמשים שמזהים את הכרטיס שלהם כ-VISA ונרצה למפות בהמשך לגוף המנפיק בפועל.",
    nextStep: "בהמשך נחבר את הבחירה לגוף המנפיק הרלוונטי דרך ספק חיצוני.",
  },
  {
    id: "mastercard",
    title: "Mastercard",
    badge: "מותג כרטיס",
    description:
      "אפשרות כללית למשתמשים שמזהים את הכרטיס שלהם כ-Mastercard ונמפה אותו בהמשך לגוף המתאים.",
    nextStep: "בהמשך נחבר את הבחירה לגוף המנפיק הרלוונטי דרך ספק חיצוני.",
  },
];

export function getCreditCardProviderById(providerId: string) {
  return creditCardProviders.find((provider) => provider.id === providerId) ?? null;
}
