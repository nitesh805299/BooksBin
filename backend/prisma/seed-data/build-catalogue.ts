/**
 * Catalogue builder — Open Library (openlibrary.org) se asli books ka metadata laakar
 * `catalogue.json` banata hai. Seed script (prisma/seed.ts) usi file ko database mein daalta hai.
 *
 * Chalane ke liye:  npm run catalogue:build
 *
 * ⚠ Dhyan rahe:
 *  - Title, author, ISBN, description aur cover Open Library ke public data se hain.
 *    Yeh community-edited data hai — galtiyan ho sakti hain. Live bikri se pehle verify karna hoga.
 *  - PRICES asli nahi hain. Open Library prices nahi deta; yahan MRP aur selling price
 *    demo ke liye generate hote hain. Asli price store owner tay karega.
 *  - Cover images Open Library ke server se seedha load hoti hain; production se pehle
 *    image usage ke terms dekhne honge.
 */
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
import net from "node:net";
import path from "node:path";

// Node pehle IPv6 aur IPv4 dono try karta hai aur har ek ko sirf 250ms deta hai.
// Dheeme network par yeh kam padta hai, isliye time badha dete hain.
net.setDefaultAutoSelectFamilyAttemptTimeout(5000);

interface CategoryPlan {
  name: string;
  slug: string;
  description: string;
  target: number;
  /** Open Library search queries, priority order mein. */
  queries: string[];
  /** Kaunsi languages chalegi (Open Library codes). Default: sirf English. */
  languages?: string[];
  /** Diya ho to sirf inhi lekhakon ki books (naam ka koi hissa match hona chahiye). */
  authors?: string[];
  /** Book ke subjects mein inme se kuch hona chahiye. */
  subjectMustMatch?: RegExp;
  /** Aise subjects wali books nahi. */
  subjectMustNotMatch?: RegExp;
}

const HINDI_AUTHORS = [
  "Premchand", "प्रेमचंद", "Harivansh Rai Bachchan", "हरिवंशराय बच्चन", "Mahadevi Verma", "महादेवी वर्मा",
  "Jaishankar Prasad", "जयशंकर प्रसाद", "Phanishwar Nath Renu", "फणीश्वरनाथ रेणु", "Bhisham Sahni", "भीष्म साहनी",
  "Nirmal Verma", "निर्मल वर्मा", "Mannu Bhandari", "मन्नू भंडारी", "Dharamvir Bharati", "धर्मवीर भारती",
  "Shrilal Shukla", "Srilal Shukla", "श्रीलाल शुक्ल", "Krishna Sobti", "कृष्णा सोबती", "Yashpal", "यशपाल",
  "Amrita Pritam", "अमृता प्रीतम", "Kamleshwar", "कमलेश्वर", "Divya Prakash Dubey", "दिव्य प्रकाश दुबे",
  "Suryakant Tripathi", "Nirala", "निराला", "Agyeya", "अज्ञेय", "Harishankar Parsai", "हरिशंकर परसाई",
  "Mohan Rakesh", "मोहन राकेश", "Rahi Masoom Raza", "राही मासूम रज़ा", "Manav Kaul", "मानव कौल",
  "Ramdhari Singh Dinkar", "रामधारी सिंह दिनकर", "Maithili Sharan Gupt", "मैथिलीशरण गुप्त", "Gulzar", "गुलज़ार",
  "Kumar Vishwas", "कुमार विश्वास", "Devaki Nandan Khatri", "देवकीनंदन खत्री", "Vibhuti Narayan Rai",
  "Geetanjali Shree", "गीतांजलि श्री", "Surender Mohan Pathak", "सुरेन्द्र मोहन पाठक", "Neelotpal Mrinal",
  "Bhishma Sahani", "Bhisham Sahani", "Dharmavira Bharati", "Dharmvir Bharati", "Srilala Sukla", "Shrilal Shukl",
  "Krishna Sobati", "Phanishvaranatha Renu", "Phanishwarnath Renu", "Jayasankara Prasada", "Jaishankar Prasad",
  "Mahadevi Varma", "Premacanda", "Premchand Munshi", "Munshi Premchand", "Nirmala Varma", "Harivansarai Baccana",
];

const SHAYARI_AUTHORS = [
  "Gulzar", "Mirza Ghalib", "Ghalib", "Faiz Ahmad Faiz", "Faiz Ahmed Faiz", "Rahat Indori", "Javed Akhtar",
  "Jaun Elia", "Allama Iqbal", "Muhammad Iqbal", "Kumar Vishwas", "Rumi", "Kabir", "Rabindranath Tagore",
  "Rupi Kaur", "Rithvik Singh", "Nikita Gill", "Atticus", "Lang Leav", "Amanda Lovelace", "Mary Oliver",
  "Pablo Neruda", "Khalil Gibran", "Kahlil Gibran", "Sylvia Plath", "Maya Angelou", "Shel Silverstein",
  "Ogden Nash", "P. G. Wodehouse", "Douglas Adams", "Terry Pratchett", "Jerome K. Jerome", "Ruskin Bond",
  "R. K. Laxman", "Khushwant Singh", "David Sedaris", "Bill Bryson", "Mindy Kaling", "Trevor Noah",
];

// Order = display order. (Fetch karte waqt specific categories pehle bhari jaati hain — neeche FILL_ORDER dekho.)
const CATEGORIES: CategoryPlan[] = [
  {
    name: "Self-Help & Personal Development",
    slug: "self-help-personal-development",
    description: "Habits, focus and the slow work of becoming better at being yourself.",
    target: 90,
    queries: ['subject:"self-help"', 'subject:"self-improvement"', 'subject:"personal development"', 'subject:"success"', 'subject:"conduct of life"'],
  },
  {
    name: "Fiction & Contemporary Novels",
    slug: "fiction-contemporary-novels",
    description: "Novels that hold a mirror to the present, and the classics that taught them how.",
    target: 100,
    queries: ['subject:"literary fiction"', 'subject:"contemporary fiction"', 'subject:"domestic fiction"', 'subject:"fiction" subject:"classics"', 'subject:"fiction"'],
  },
  {
    name: "Romance & Love Stories",
    slug: "romance-love-stories",
    description: "First glances, long silences and the stories people tell about each other.",
    target: 60,
    queries: ['subject:"romance"', 'subject:"love stories"', 'subject:"man-woman relationships" subject:"fiction"'],
  },
  {
    name: "Mystery, Thriller & Crime",
    slug: "mystery-thriller-crime",
    description: "Locked rooms, unreliable narrators and the last page you did not see coming.",
    target: 50,
    queries: ['subject:"mystery"', 'subject:"thriller"', 'subject:"detective and mystery stories"', 'subject:"crime fiction"'],
  },
  {
    name: "Fantasy & Science Fiction",
    slug: "fantasy-science-fiction",
    description: "Other worlds, drawn carefully enough to believe in.",
    target: 45,
    queries: ['subject:"fantasy fiction"', 'subject:"science fiction"', 'subject:"fantasy"'],
  },
  {
    name: "Business & Entrepreneurship",
    slug: "business-entrepreneurship",
    description: "How companies are built, run and occasionally rescued.",
    target: 65,
    queries: ['subject:"entrepreneurship"', 'subject:"business"', 'subject:"leadership"', 'subject:"management"', 'subject:"economics"', 'subject:"finance, personal"'],
  },
  {
    name: "Psychology & Human Behaviour",
    slug: "psychology-human-behaviour",
    description: "Why we decide, remember and misjudge the way we do.",
    target: 45,
    queries: ['subject:"psychology"', 'subject:"human behavior"', 'subject:"cognitive psychology"', 'subject:"social psychology"'],
  },
  {
    name: "Biography & Autobiography",
    slug: "biography-autobiography",
    description: "Whole lives, told by the people who lived them or studied them closely.",
    target: 35,
    queries: ['subject:"autobiography"', 'subject:"biography"', 'subject:"memoirs"'],
  },
  {
    name: "Hindi Literature & Novels",
    slug: "hindi-literature-novels",
    description: "Hindi sahitya: novels, stories and the voices that shaped the language.",
    target: 30,
    languages: ["hin"],
    authors: HINDI_AUTHORS,
    queries: [
      'author:"Premchand"', 'author:"प्रेमचंद"', 'author:"Harivansh Rai Bachchan"', 'author:"Dharamvir Bharati"',
      'author:"Bhisham Sahni"', 'author:"Mannu Bhandari"', 'author:"Shrilal Shukla"', 'author:"Phanishwar Nath Renu"',
      'author:"Jaishankar Prasad"', 'author:"Mahadevi Verma"', 'author:"Nirmal Verma"', 'author:"Krishna Sobti"',
      'author:"Yashpal"', 'author:"Amrita Pritam"', 'author:"Mohan Rakesh"', 'author:"Harishankar Parsai"',
      'author:"Ramdhari Singh Dinkar"', 'author:"Devaki Nandan Khatri"', 'author:"Divya Prakash Dubey"',
      'author:"Manav Kaul"', 'author:"Agyeya"', 'author:"Surender Mohan Pathak"', 'author:"Geetanjali Shree"',
      'author:"Rahi Masoom Raza"', 'author:"Kumar Vishwas"', 'language:hin subject:"fiction"',
    ],
  },
  {
    name: "Philosophy & Spirituality",
    slug: "philosophy-spirituality",
    description: "Old questions about how to live, asked again.",
    target: 25,
    queries: ['subject:"philosophy"', 'subject:"spirituality"', 'subject:"spiritual life"'],
  },
  {
    name: "History & Culture",
    slug: "history-culture",
    description: "How the world got this way, one period at a time.",
    target: 25,
    queries: ['subject:"world history"', 'subject:"india" subject:"history"', 'subject:"civilization"', 'subject:"history"'],
  },
  {
    name: "Shayari, Poetry & Humor",
    slug: "shayari-poetry-humor",
    description: "Verse for the quiet hours and wit for the loud ones.",
    target: 30,
    languages: ["eng", "hin", "urd"],
    authors: SHAYARI_AUTHORS,
    subjectMustMatch: /^(poetry|poems|english poetry|american poetry|urdu poetry|hindi poetry|love poetry|ghazals?|verse|humou?r|wit and humou?r|humorous (stories|fiction)|satire)\b/i,
    subjectMustNotMatch: /juvenile|children|picture book/i,
    queries: [
      'author:"Gulzar"', 'author:"P. G. Wodehouse"', 'author:"Mirza Ghalib"', 'author:"Ruskin Bond"', 'author:"Faiz Ahmad Faiz"',
      'author:"Jerome K. Jerome"', 'author:"Rahat Indori"', 'author:"Douglas Adams"', 'author:"Rupi Kaur"',
      'author:"Javed Akhtar"', 'author:"Jaun Elia"', 'author:"Kumar Vishwas"', 'author:"Rumi"', 'author:"Kabir"',
      'author:"Rupi Kaur"', 'author:"Khalil Gibran"', 'author:"Rabindranath Tagore"', 'author:"Ruskin Bond"',
      'author:"P. G. Wodehouse"', 'author:"Jerome K. Jerome"', 'author:"Mary Oliver"', 'author:"Pablo Neruda"',
      'subject:"poetry"', 'subject:"wit and humor"', 'subject:"humorous stories"', 'subject:"humor"',
    ],
  },
];

// Jo category sabse "specific" hai use pehle bharte hain, taaki general "Fiction" sab kuch na le jaye.
const FILL_ORDER = [
  "hindi-literature-novels",
  "shayari-poetry-humor",
  "self-help-personal-development",
  "business-entrepreneurship",
  "psychology-human-behaviour",
  "biography-autobiography",
  "history-culture",
  "philosophy-spirituality",
  "mystery-thriller-crime",
  "fantasy-science-fiction",
  "romance-love-stories",
  "fiction-contemporary-novels",
];

const USER_AGENT = "BooksBinDemo/0.1 (personal learning project; catalogue seed builder)";
const SEARCH_FIELDS = [
  "key",
  "title",
  "subtitle",
  "author_name",
  "cover_i",
  "language",
  "subject",
  "readinglog_count",
  "editions",
  "editions.key",
  "editions.title",
  "editions.subtitle",
  "editions.isbn",
  "editions.publisher",
  "editions.language",
  "editions.cover_i",
].join(",");

interface SearchEdition {
  title?: string;
  subtitle?: string;
  isbn?: string[];
  publisher?: string[];
  language?: string[];
  cover_i?: number;
}

interface SearchDoc {
  key: string;
  title?: string;
  subtitle?: string;
  author_name?: string[];
  cover_i?: number;
  language?: string[];
  subject?: string[];
  readinglog_count?: number;
  editions?: { docs?: SearchEdition[] };
}

export interface CatalogueBook {
  categorySlug: string;
  workKey: string;
  title: string;
  subtitle: string | null;
  authorName: string;
  publisher: string | null;
  isbn10: string | null;
  isbn13: string | null;
  language: string;
  description: string | null;
  coverImageUrl: string;
  mrp: number;
  sellingPrice: number;
  popularity: number;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function getJson<T>(url: string, attempt = 1): Promise<T | null> {
  try {
    const response = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/json" } });
    if (response.status === 429 || response.status >= 500) throw new Error(`HTTP ${response.status}`);
    if (!response.ok) return null;
    return (await response.json()) as T;
  } catch (error) {
    if (attempt >= 4) {
      console.warn(`  ! giving up on ${url}: ${String(error)}`);
      return null;
    }
    await sleep(1500 * attempt);
    return getJson<T>(url, attempt + 1);
  }
}

const BLOCKED_SUBJECT = /erotic|pornograph|adult fiction/i;
const BLOCKED_TITLE = /\.com\b|online available|\[|\]|\bworks\b|\bselections\b|\bnovels \(|\bcollection\b|\bbox(ed)? set\b|\b\d+ (books|novels)\b|\/|study guide|sparknotes|cliffs ?notes|summary of/i;

function clean(text: string | undefined, max: number): string | null {
  if (!text) return null;
  const value = text.replace(/\s+/g, " ").trim();
  return value.length > 0 && value.length <= max ? value : null;
}

const LATIN_ONLY = /^[\u0020-\u024F\u2010-\u201F]+$/;

/** Pehla author lo. Naam Latin script mein na ho to bracket ke andar wala Latin naam dhoondho: "孙武 (Sun Tzu)" -> "Sun Tzu". */
function pickAuthor(names: string[] | undefined, allowNonLatin: boolean): string | null {
  for (const raw of names ?? []) {
    let name = raw.replace(/\s+/g, " ").replace(/\.$/, "").trim();
    // Pehle accents hatao: "Faiẓ Aḥmad Faiẓ" -> "Faiz Ahmad Faiz" (Devanagari par asar nahi).
    name = name.normalize("NFD").replace(/[\u0300-\u036f\u0323\u0331]/g, "").normalize("NFC");
    // "Rumi (Jalāl ad-Dīn ...)" -> "Rumi"; "Faiẓ Aḥmad Faiẓ" -> "Faiz Ahmad Faiz"
    const outside = name.replace(/\s*\(.*?\)\s*/g, " ").trim();
    if (outside && LATIN_ONLY.test(outside)) name = outside;
    if (LATIN_ONLY.test(name)) name = name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").normalize("NFC");
    if (!name) continue;
    if (LATIN_ONLY.test(name) || allowNonLatin) return name.length <= 120 ? name : null;
    const inBrackets = /\(([^)]+)\)/.exec(name)?.[1]?.trim();
    if (inBrackets && LATIN_ONLY.test(inBrackets)) return inBrackets;
  }
  return null;
}

const SMALL_WORDS = new Set(["a", "an", "and", "as", "at", "but", "by", "for", "in", "of", "on", "or", "the", "to", "with", "from"]);

/**
 * Title saaf karo:
 *  - "Twisted Love (Collector's Edition)" / "Green Eggs and Ham (1988)" -> bracket wala edition note hatao
 *  - "A brief history of time" -> "A Brief History of Time"
 */
function fixTitleCase(rawTitle: string): string {
  const title = rawTitle
    .replace(/(?<![A-Z])\.$/, "")
    .replace(/\s*\((?:[^)]*\b(?:edition|ed\.|collector|anniversary|illustrated|deluxe|reprint|novel|book \d+)\b[^)]*|\d{4})\)\s*$/i, "")
    .trim();
  const words = title.split(" ");
  const needsFix = words.some((word, index) => index > 0 && /^[a-z]/.test(word) && !SMALL_WORDS.has(word));
  if (!needsFix || words.length < 2) return title;
  return words
    .map((word, index) => (index > 0 && SMALL_WORDS.has(word.toLowerCase()) ? word.toLowerCase() : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(" ");
}

/** Demo price — work key ke hash se, taaki har baar same book ka same price aaye. */
function demoPrice(workKey: string): { mrp: number; sellingPrice: number } {
  const hash = createHash("sha256").update(workKey).digest();
  const mrps = [199, 249, 299, 325, 350, 399, 450, 499, 550, 599, 699, 799];
  const discounts = [0, 0, 5, 10, 10, 15, 20, 20, 25, 30];
  const mrp = mrps[(hash[0] ?? 0) % mrps.length] ?? 399;
  const discount = discounts[(hash[1] ?? 0) % discounts.length] ?? 10;
  return { mrp, sellingPrice: Math.round((mrp * (100 - discount)) / 100) };
}

const DEVANAGARI = /[\u0900-\u097F]/;

/** "Bhīshma Sāhanī" -> "bhishma sahani": accents hatao taaki naam match ho sake. */
const normaliseName = (text: string) =>
  text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z\u0900-\u097F]+/g, " ").trim();

/** Pura naam match hona chahiye ("Gulzar" == "Gulzar", par "Nadir Gulzar" nahi). Bracket ke andar ka hissa ignore. */
function matchesAuthor(names: string[] | undefined, allowed: string[]): boolean {
  const wanted = new Set(allowed.map(normaliseName));
  return (names ?? []).some((name) => {
    const full = normaliseName(name.replace(/\(.*?\)/g, ""));
    return wanted.has(full) || wanted.has(full.replace(/^munshi /, ""));
  });
}

function toBook(doc: SearchDoc, category: CategoryPlan): CatalogueBook | null {
  const languagesAllowed = category.languages ?? ["eng"];
  const allowDevanagari = languagesAllowed.includes("hin");
  const edition = doc.editions?.docs?.[0];
  const rawTitle = clean(edition?.title ?? doc.title, 110);
  const title = rawTitle ? fixTitleCase(rawTitle) : null;
  const authorName = pickAuthor(doc.author_name, allowDevanagari);
  const coverId = edition?.cover_i ?? doc.cover_i;
  if (!title || !authorName || !coverId) return null;
  if (BLOCKED_TITLE.test(title)) return null;

  const subjects = doc.subject ?? [];
  if (subjects.some((subject) => BLOCKED_SUBJECT.test(subject))) return null;
  if (category.subjectMustNotMatch && subjects.some((subject) => category.subjectMustNotMatch?.test(subject))) return null;

  // Author list wali category: ya to author list mein ho, ya subject sahi ho.
  const authorOk = category.authors ? matchesAuthor(doc.author_name, category.authors) : true;
  const subjectOk = category.subjectMustMatch ? subjects.some((subject) => category.subjectMustMatch?.test(subject)) : true;
  if (category.slug === "hindi-literature-novels" && !authorOk) return null;
  // Shayari: ya to list wala kavi/humorist, ya phir English poetry/humour subject wali book.
  if (category.slug === "shayari-poetry-humor") {
    const english = (edition?.language ?? doc.language ?? []).includes("eng");
    if (!authorOk && !(subjectOk && english)) return null;
  }

  const languages = edition?.language ?? doc.language ?? [];
  if (!languages.some((language) => languagesAllowed.includes(language))) return null;

  // Title sirf Latin ya (Hindi wali categories mein) Devanagari script mein.
  const latinTitle = allowDevanagari ? /^[\u0000-\u024F\u2010-\u201F]+$/.test(title) : /^[\u0000-\u00FF\u2010-\u201F]+$/.test(title);
  if (!latinTitle && !(allowDevanagari && DEVANAGARI.test(title))) return null;

  const isHindi = languages.includes("hin") && !languages.includes("eng");
  const language = isHindi || DEVANAGARI.test(title) ? "Hindi" : languages.includes("urd") && !languages.includes("eng") ? "Urdu" : "English";

  const isbns = edition?.isbn ?? [];
  const isbn13 = isbns.find((isbn) => /^97[89]\d{10}$/.test(isbn)) ?? null;
  const isbn10 = isbns.find((isbn) => /^\d{9}[\dX]$/.test(isbn)) ?? null;

  return {
    categorySlug: category.slug,
    workKey: doc.key,
    title,
    subtitle: clean(edition?.subtitle ?? doc.subtitle, 200),
    authorName,
    publisher: clean(edition?.publisher?.[0], 170),
    isbn10,
    isbn13,
    language,
    description: null,
    coverImageUrl: `https://covers.openlibrary.org/b/id/${coverId}-L.jpg`,
    popularity: doc.readinglog_count ?? 0,
    ...demoPrice(doc.key),
  };
}

/** Open Library ke description mein aksar source notes aur markdown hota hai — use saaf karo. */
function cleanDescription(raw: unknown): string | null {
  const text = typeof raw === "string" ? raw : typeof raw === "object" && raw !== null && "value" in raw ? String((raw as { value: unknown }).value) : "";
  if (!text) return null;

  let value = text
    .split(/\n-{3,}|\n\s*\(\[?source|\n\s*\[source|\nSee also:|\n\s*Also contained in:|\n\s*Contains:/i)[0] ?? "";
  value = value
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1") // [text](url) -> text
    .replace(/\[\d+\]:\s*\S+/g, "")
    .replace(/\[([^\]]+)\]\[\d+\]/g, "$1")
    .replace(/<[^>]+>/g, "")
    .replace(/[*_]{1,2}([^*_]+)[*_]{1,2}/g, "$1")
    .replace(/\r/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  value = value.replace(/^(>\s*)+/gm, "").replace(/^["“]+|["”]+$/g, "").trim();

  if (value.length < 60) return null;
  if (/openlibrary\.org|^duplicate of|^this is a duplicate/i.test(value)) return null;
  if (value.length > 1400) {
    const cut = value.slice(0, 1400);
    value = `${cut.slice(0, Math.max(cut.lastIndexOf(". "), 900) + 1).trim()}`;
  }
  return value;
}

async function fillCategory(category: CategoryPlan, taken: Set<string>, seenTitles: Set<string>): Promise<CatalogueBook[]> {
  const englishOnly = (category.languages ?? ["eng"]).join() === "eng";
  const books: CatalogueBook[] = [];

  for (const query of category.queries) {
    const maxPages = query.startsWith("author:") ? 1 : 4;
    for (let page = 1; page <= maxPages && books.length < category.target; page += 1) {
      const languageFilter = englishOnly && !query.includes("language:") ? " language:eng" : "";
      const url =
        `https://openlibrary.org/search.json?q=${encodeURIComponent(query + languageFilter)}` +
        `&fields=${SEARCH_FIELDS}&sort=readinglog&limit=100&page=${page}`;
      const result = await getJson<{ docs: SearchDoc[] }>(url);
      await sleep(700);
      const docs = result?.docs ?? [];
      if (docs.length === 0) break;

      for (const doc of docs) {
        if (books.length >= category.target) break;
        if (taken.has(doc.key)) continue;
        const book = toBook(doc, category);
        if (!book) continue;
        const titleKey = `${book.title.toLowerCase()}|${book.authorName.toLowerCase()}`;
        if (seenTitles.has(titleKey)) continue;
        // Ek category mein ek lekhak ki zyada se zyada 4 books — variety ke liye.
        const authorKey = normaliseName(book.authorName);
        const authorLimit = category.slug === "hindi-literature-novels" ? 5 : category.slug === "shayari-poetry-humor" ? 3 : 4;
        if (books.filter((item) => normaliseName(item.authorName) === authorKey).length >= authorLimit) continue;
        taken.add(doc.key);
        seenTitles.add(titleKey);
        books.push(book);
      }
    }
    if (books.length >= category.target) break;
  }

  console.log(`${category.name}: ${books.length}/${category.target}`);
  return books;
}

async function addDescriptions(books: CatalogueBook[]): Promise<void> {
  let done = 0;
  const queue = [...books];
  const worker = async () => {
    for (let book = queue.shift(); book; book = queue.shift()) {
      const work = await getJson<{ description?: unknown }>(`https://openlibrary.org${book.workKey}.json`);
      const description = cleanDescription(work?.description);
      // English books ke liye sirf English description rakho (kuch records mein French/Spanish text hota hai).
      const looksEnglish = (description?.match(/\b(the|and|of|to|in|is|a)\b/gi)?.length ?? 0) >= 6;
      book.description = description && (book.language !== "English" || looksEnglish) ? description : null;
      done += 1;
      if (done % 50 === 0) console.log(`  descriptions: ${done}/${books.length}`);
      await sleep(350);
    }
  };
  await Promise.all([worker(), worker(), worker()]);
}

async function main() {
  const onlyCategory = process.argv[2];
  const taken = new Set<string>();
  const seenTitles = new Set<string>();
  const byCategory = new Map<string, CatalogueBook[]>();

  for (const slug of FILL_ORDER) {
    if (onlyCategory && slug !== onlyCategory) continue;
    const category = CATEGORIES.find((item) => item.slug === slug);
    if (!category) continue;
    byCategory.set(slug, await fillCategory(category, taken, seenTitles));
  }

  const books = CATEGORIES.flatMap((category) => byCategory.get(category.slug) ?? []);
  console.log(`Fetching descriptions for ${books.length} books...`);
  await addDescriptions(books);

  const output = {
    generatedAt: new Date().toISOString(),
    source: "Open Library (openlibrary.org) search and works APIs",
    notes: [
      "Metadata is community-edited public data and has not been verified.",
      "Prices are generated demo values, not real retail prices.",
    ],
    categories: CATEGORIES.map(({ queries: _queries, ...category }, index) => ({ ...category, displayOrder: index + 1 })),
    books,
  };

  const file = path.join(__dirname, onlyCategory ? `catalogue.${onlyCategory}.json` : "catalogue.json");
  writeFileSync(file, `${JSON.stringify(output, null, 1)}\n`, "utf8");

  const withDescription = books.filter((book) => book.description).length;
  console.log(`\nWrote ${books.length} books (${withDescription} with descriptions) to ${file}`);
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
