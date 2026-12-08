/**
 * The verse of the day. A stored `DailyVerse` for today wins; otherwise a verse
 * is picked from this list by the calendar day, so it changes every day for
 * everyone without anything to maintain. Each entry carries the API book id so
 * the reader can open the exact chapter and verse.
 */

export const DAILY_VERSES = [
  { book: "JHN", chapter: 3, verse: 16, reference: "John 3:16", text: "For God so loved the world, that he gave his only begotten Son, that whosoever believeth in him should not perish, but have everlasting life." },
  { book: "PSA", chapter: 23, verse: 1, reference: "Psalm 23:1", text: "The LORD is my shepherd; I shall not want." },
  { book: "PHP", chapter: 4, verse: 13, reference: "Philippians 4:13", text: "I can do all things through Christ which strengtheneth me." },
  { book: "JER", chapter: 29, verse: 11, reference: "Jeremiah 29:11", text: "For I know the thoughts that I think toward you, saith the LORD, thoughts of peace, and not of evil, to give you an expected end." },
  { book: "ROM", chapter: 8, verse: 28, reference: "Romans 8:28", text: "And we know that all things work together for good to them that love God, to them who are the called according to his purpose." },
  { book: "PRO", chapter: 3, verse: 5, reference: "Proverbs 3:5", text: "Trust in the LORD with all thine heart; and lean not unto thine own understanding." },
  { book: "ISA", chapter: 40, verse: 31, reference: "Isaiah 40:31", text: "But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles; they shall run, and not be weary; and they shall walk, and not faint." },
  { book: "PSA", chapter: 46, verse: 1, reference: "Psalm 46:1", text: "God is our refuge and strength, a very present help in trouble." },
  { book: "MAT", chapter: 11, verse: 28, reference: "Matthew 11:28", text: "Come unto me, all ye that labour and are heavy laden, and I will give you rest." },
  { book: "JOS", chapter: 1, verse: 9, reference: "Joshua 1:9", text: "Have not I commanded thee? Be strong and of a good courage; be not afraid, neither be thou dismayed: for the LORD thy God is with thee whithersoever thou goest." },
  { book: "PSA", chapter: 119, verse: 105, reference: "Psalm 119:105", text: "Thy word is a lamp unto my feet, and a light unto my path." },
  { book: "1CO", chapter: 13, verse: 13, reference: "1 Corinthians 13:13", text: "And now abideth faith, hope, charity, these three; but the greatest of these is charity." },
  { book: "GAL", chapter: 5, verse: 22, reference: "Galatians 5:22", text: "But the fruit of the Spirit is love, joy, peace, longsuffering, gentleness, goodness, faith," },
  { book: "HEB", chapter: 11, verse: 1, reference: "Hebrews 11:1", text: "Now faith is the substance of things hoped for, the evidence of things not seen." },
  { book: "JAS", chapter: 1, verse: 22, reference: "James 1:22", text: "But be ye doers of the word, and not hearers only, deceiving your own selves." },
  { book: "1PE", chapter: 5, verse: 7, reference: "1 Peter 5:7", text: "Casting all your care upon him; for he careth for you." },
  { book: "PSA", chapter: 27, verse: 1, reference: "Psalm 27:1", text: "The LORD is my light and my salvation; whom shall I fear? the LORD is the strength of my life; of whom shall I be afraid?" },
  { book: "ISA", chapter: 41, verse: 10, reference: "Isaiah 41:10", text: "Fear thou not; for I am with thee: be not dismayed; for I am thy God: I will strengthen thee; yea, I will help thee; yea, I will uphold thee with the right hand of my righteousness." },
  { book: "ROM", chapter: 12, verse: 2, reference: "Romans 12:2", text: "And be not conformed to this world: but be ye transformed by the renewing of your mind, that ye may prove what is that good, and acceptable, and perfect, will of God." },
  { book: "EPH", chapter: 2, verse: 8, reference: "Ephesians 2:8", text: "For by grace are ye saved through faith; and that not of yourselves: it is the gift of God:" },
  { book: "PSA", chapter: 37, verse: 4, reference: "Psalm 37:4", text: "Delight thyself also in the LORD; and he shall give thee the desires of thine heart." },
  { book: "PRO", chapter: 18, verse: 10, reference: "Proverbs 18:10", text: "The name of the LORD is a strong tower: the righteous runneth into it, and is safe." },
  { book: "LAM", chapter: 3, verse: 22, reference: "Lamentations 3:22", text: "It is of the LORD's mercies that we are not consumed, because his compassions fail not." },
  { book: "MIC", chapter: 6, verse: 8, reference: "Micah 6:8", text: "He hath shewed thee, O man, what is good; and what doth the LORD require of thee, but to do justly, and to love mercy, and to walk humbly with thy God?" },
  { book: "MAT", chapter: 6, verse: 33, reference: "Matthew 6:33", text: "But seek ye first the kingdom of God, and his righteousness; and all these things shall be added unto you." },
  { book: "JHN", chapter: 14, verse: 6, reference: "John 14:6", text: "Jesus saith unto him, I am the way, the truth, and the life: no man cometh unto the Father, but by me." },
  { book: "ACT", chapter: 1, verse: 8, reference: "Acts 1:8", text: "But ye shall receive power, after that the Holy Ghost is come upon you: and ye shall be witnesses unto me both in Jerusalem, and in all Judaea, and in Samaria, and unto the uttermost part of the earth." },
  { book: "ROM", chapter: 5, verse: 8, reference: "Romans 5:8", text: "But God commendeth his love toward us, in that, while we were yet sinners, Christ died for us." },
  { book: "2CO", chapter: 5, verse: 17, reference: "2 Corinthians 5:17", text: "Therefore if any man be in Christ, he is a new creature: old things are passed away; behold, all things are become new." },
  { book: "PSA", chapter: 91, verse: 1, reference: "Psalm 91:1", text: "He that dwelleth in the secret place of the most High shall abide under the shadow of the Almighty." },
  { book: "ISA", chapter: 26, verse: 3, reference: "Isaiah 26:3", text: "Thou wilt keep him in perfect peace, whose mind is stayed on thee: because he trusteth in thee." },
  { book: "PSA", chapter: 34, verse: 8, reference: "Psalm 34:8", text: "O taste and see that the LORD is good: blessed is the man that trusteth in him." },
  { book: "PRO", chapter: 16, verse: 3, reference: "Proverbs 16:3", text: "Commit thy works unto the LORD, and thy thoughts shall be established." },
  { book: "JHN", chapter: 8, verse: 32, reference: "John 8:32", text: "And ye shall know the truth, and the truth shall make you free." },
  { book: "HEB", chapter: 4, verse: 12, reference: "Hebrews 4:12", text: "For the word of God is quick, and powerful, and sharper than any twoedged sword, piercing even to the dividing asunder of soul and spirit, and of the joints and marrow, and is a discerner of the thoughts and intents of the heart." },
  { book: "1JN", chapter: 1, verse: 9, reference: "1 John 1:9", text: "If we confess our sins, he is faithful and just to forgive us our sins, and to cleanse us from all unrighteousness." },
  { book: "ZEP", chapter: 3, verse: 17, reference: "Zephaniah 3:17", text: "The LORD thy God in the midst of thee is mighty; he will save, he will rejoice over thee with joy; he will rest in his love, he will joy over thee with singing." },
  { book: "PSA", chapter: 121, verse: 1, reference: "Psalm 121:1", text: "I will lift up mine eyes unto the hills, from whence cometh my help." },
  { book: "MAT", chapter: 5, verse: 16, reference: "Matthew 5:16", text: "Let your light so shine before men, that they may see your good works, and glorify your Father which is in heaven." },
  { book: "ROM", chapter: 15, verse: 13, reference: "Romans 15:13", text: "Now the God of hope fill you with all joy and peace in believing, that ye may abound in hope, through the power of the Holy Ghost." },
];

/** Today's verse: one list entry per calendar day, so it changes every day. */
export function dailyVerseFor(date = new Date()) {
  const day = Math.floor(
    Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()) / 86400000,
  );
  const index = ((day % DAILY_VERSES.length) + DAILY_VERSES.length) % DAILY_VERSES.length;
  return DAILY_VERSES[index];
}

const BOOK_IDS = {
  genesis: "GEN", exodus: "EXO", leviticus: "LEV", numbers: "NUM", deuteronomy: "DEU",
  joshua: "JOS", judges: "JDG", ruth: "RUT", "1 samuel": "1SA", "2 samuel": "2SA",
  "1 kings": "1KI", "2 kings": "2KI", "1 chronicles": "1CH", "2 chronicles": "2CH",
  ezra: "EZR", nehemiah: "NEH", esther: "EST", job: "JOB", psalm: "PSA", psalms: "PSA",
  proverbs: "PRO", ecclesiastes: "ECC", "song of solomon": "SNG", "song of songs": "SNG",
  isaiah: "ISA", jeremiah: "JER", lamentations: "LAM", ezekiel: "EZK", daniel: "DAN",
  hosea: "HOS", joel: "JOL", amos: "AMO", obadiah: "OBA", jonah: "JON", micah: "MIC",
  nahum: "NAM", habakkuk: "HAB", zephaniah: "ZEP", haggai: "HAG", zechariah: "ZEC",
  malachi: "MAL", matthew: "MAT", mark: "MRK", luke: "LUK", john: "JHN", acts: "ACT",
  romans: "ROM", "1 corinthians": "1CO", "2 corinthians": "2CO", galatians: "GAL",
  ephesians: "EPH", philippians: "PHP", colossians: "COL", "1 thessalonians": "1TH",
  "2 thessalonians": "2TH", "1 timothy": "1TI", "2 timothy": "2TI", titus: "TIT",
  philemon: "PHM", hebrews: "HEB", james: "JAS", "1 peter": "1PE", "2 peter": "2PE",
  "1 john": "1JN", "2 john": "2JN", "3 john": "3JN", jude: "JUD", revelation: "REV",
};

/**
 * Where a verse lives in the reader: `{ book, chapter, verse }`.
 * Stored rows may already carry the fields; otherwise the reference is parsed.
 */
export function verseLocation(row) {
  if (row?.book && row?.chapter) {
    return { book: row.book, chapter: Number(row.chapter), verse: Number(row.verse) || undefined };
  }
  const match = /^(.+?)\s+(\d+):(\d+)/.exec(String(row?.reference || "").trim());
  if (!match) return null;
  const book = BOOK_IDS[match[1].trim().toLowerCase()];
  if (!book) return null;
  return { book, chapter: Number(match[2]), verse: Number(match[3]) };
}
