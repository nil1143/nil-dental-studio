/*
 * Idempotent sample data: `npm run db:seed` (after `db:migrate`). Safe to run repeatedly; it only adds.
 * Prices, durations and hours are invented. Every service has one complete text row per locale.
 */
import { eq, inArray } from "drizzle-orm";
import { db } from "./index";
import { locales, type Locale } from "../i18n/config";
import { serviceTranslations, services, workingHours } from "./schema/clinic";

type ServiceText = { name: string; description: string; details: string[]; expect: string[] };

type SeedService = {
  slug: string;
  durationMinutes: number;
  priceCents: number;
} & Record<Locale, ServiceText>;

// Listed in display order.
const seedServices: SeedService[] = [
  {
    "slug": "checkup",
    "durationMinutes": 30,
    "priceCents": 20000,
    "en": {
      "name": "Check-up and consultation",
      "description": "A full examination, a clear explanation of what we see and a plan you can take home.",
      "details": [
        "Your first visit, or your regular one. We look at your teeth, gums and bite, take digital X-rays if they are needed, and tell you plainly what we see.",
        "You leave with a written plan in order of priority, with the cost of each step, so you can decide what to do and when."
      ],
      "expect": [
        "A short conversation about your health and any concerns",
        "A full examination of teeth, gums and bite",
        "Digital X-rays only where they add something",
        "A written plan with costs, in order of priority"
      ]
    },
    "pl": {
      "name": "Przegląd i konsultacja",
      "description": "Pełne badanie, jasne wyjaśnienie tego, co widzimy, i plan, który zabierasz do domu.",
      "details": [
        "Twoja pierwsza lub regularna wizyta. Oglądamy zęby, dziąsła i zgryz, w razie potrzeby wykonujemy cyfrowe zdjęcia RTG i mówimy wprost, co widzimy.",
        "Wychodzisz z pisemnym planem uporządkowanym według priorytetów, z kosztem każdego etapu, dzięki czemu możesz zdecydować, co i kiedy zrobić."
      ],
      "expect": [
        "Krótka rozmowa o Twoim zdrowiu i ewentualnych obawach",
        "Pełne badanie zębów, dziąseł i zgryzu",
        "Cyfrowe zdjęcia RTG tylko wtedy, gdy coś wnoszą",
        "Pisemny plan z kosztami, według priorytetów"
      ]
    }
  },
  {
    "slug": "hygiene",
    "durationMinutes": 45,
    "priceCents": 30000,
    "en": {
      "name": "Hygiene and cleaning",
      "description": "Scaling, polishing and practical advice to keep your gums healthy between visits.",
      "details": [
        "A thorough clean by our hygienist to remove tartar and staining that brushing at home cannot reach.",
        "We explain what we are doing as we go, and show you simple ways to look after your gums between visits."
      ],
      "expect": [
        "A check of your gum health",
        "Scaling to remove tartar above and below the gum line",
        "Polishing to remove surface stains",
        "Practical advice for brushing and cleaning between teeth"
      ]
    },
    "pl": {
      "name": "Higienizacja",
      "description": "Skaling, polerowanie i praktyczne wskazówki, które pomogą utrzymać zdrowe dziąsła między wizytami.",
      "details": [
        "Dokładne, profesjonalne oczyszczanie zębów, które usuwa kamień i przebarwienia niedostępne dla szczoteczki w domu.",
        "Na bieżąco tłumaczymy, co robimy, i pokazujemy proste sposoby dbania o dziąsła między wizytami."
      ],
      "expect": [
        "Ocena stanu dziąseł",
        "Skaling usuwający kamień nad linią dziąseł i pod nią",
        "Polerowanie usuwające powierzchowne przebarwienia",
        "Praktyczne wskazówki dotyczące szczotkowania i czyszczenia przestrzeni między zębami"
      ]
    }
  },
  {
    "slug": "fillings",
    "durationMinutes": 45,
    "priceCents": 35000,
    "en": {
      "name": "Fillings",
      "description": "Tooth-coloured fillings that restore strength and blend with your natural teeth.",
      "details": [
        "When decay or a small fracture has damaged a tooth, we remove the damaged part and rebuild it with a tooth-coloured composite.",
        "The tooth is fully numbed first. We keep as much healthy tooth as possible and shape the filling to fit your bite."
      ],
      "expect": [
        "Local anaesthetic so you feel no pain",
        "Gentle removal of decay",
        "A tooth-coloured filling matched to your shade",
        "A bite check and polish before you leave"
      ]
    },
    "pl": {
      "name": "Wypełnienia",
      "description": "Wypełnienia w kolorze zęba, które przywracają mu wytrzymałość i wtapiają się w naturalne uzębienie.",
      "details": [
        "Gdy próchnica lub niewielkie pęknięcie uszkodzi ząb, usuwamy uszkodzoną część i odbudowujemy ją kompozytem w kolorze zęba.",
        "Najpierw ząb jest całkowicie znieczulony. Zachowujemy jak najwięcej zdrowej tkanki i kształtujemy wypełnienie tak, by pasowało do zgryzu."
      ],
      "expect": [
        "Znieczulenie miejscowe, dzięki któremu nie czujesz bólu",
        "Delikatne usunięcie próchnicy",
        "Wypełnienie w kolorze zęba dobrane do jego odcienia",
        "Sprawdzenie zgryzu i polerowanie przed wyjściem"
      ]
    }
  },
  {
    "slug": "root-canals",
    "durationMinutes": 90,
    "priceCents": 90000,
    "en": {
      "name": "Root canal treatment",
      "description": "Infection removed from inside the tooth under full numbing, so you keep your natural tooth.",
      "details": [
        "When the nerve inside a tooth is infected or inflamed, root canal treatment removes the infection and saves the tooth.",
        "It is done under full numbing, and you can ask for a break at any point. Some teeth need a second visit; we tell you in advance if yours does."
      ],
      "expect": [
        "An X-ray to plan the treatment",
        "Full numbing before we begin",
        "Cleaning and sealing of the root canals",
        "A temporary or permanent filling, and aftercare advice"
      ]
    },
    "pl": {
      "name": "Leczenie kanałowe",
      "description": "Usunięcie infekcji z wnętrza zęba w pełnym znieczuleniu, dzięki któremu zachowujesz własny ząb.",
      "details": [
        "Gdy nerw wewnątrz zęba jest zakażony lub objęty stanem zapalnym, leczenie kanałowe usuwa infekcję i ratuje ząb.",
        "Zabieg wykonujemy w pełnym znieczuleniu, a o przerwę możesz poprosić w każdej chwili. Niektóre zęby wymagają drugiej wizyty; jeśli tak będzie w Twoim przypadku, powiemy o tym wcześniej."
      ],
      "expect": [
        "Zdjęcie RTG do zaplanowania leczenia",
        "Pełne znieczulenie przed rozpoczęciem",
        "Oczyszczenie i wypełnienie kanałów korzeniowych",
        "Wypełnienie tymczasowe lub stałe oraz zalecenia po zabiegu"
      ]
    }
  },
  {
    "slug": "extractions",
    "durationMinutes": 45,
    "priceCents": 40000,
    "en": {
      "name": "Extractions",
      "description": "When a tooth cannot be saved, a planned and gentle removal with written aftercare.",
      "details": [
        "Sometimes a tooth cannot be saved. When that happens, we plan the removal carefully and make it as gentle as possible.",
        "We talk through the options for replacing the tooth, if you want one, before we begin."
      ],
      "expect": [
        "An examination and X-ray beforehand",
        "Full numbing before we begin",
        "A careful, thorough removal",
        "Written aftercare and a follow-up check"
      ]
    },
    "pl": {
      "name": "Usuwanie zębów",
      "description": "Gdy zęba nie da się uratować: zaplanowane, delikatne usunięcie i pisemne zalecenia.",
      "details": [
        "Czasem zęba nie da się uratować. Wtedy starannie planujemy jego usunięcie i przeprowadzamy je możliwie najdelikatniej.",
        "Zanim zaczniemy, omawiamy możliwości uzupełnienia brakującego zęba, jeśli tego chcesz."
      ],
      "expect": [
        "Badanie i zdjęcie RTG przed zabiegiem",
        "Pełne znieczulenie przed rozpoczęciem",
        "Staranne, dokładne usunięcie zęba",
        "Pisemne zalecenia i wizyta kontrolna"
      ]
    }
  },
  {
    "slug": "whitening",
    "durationMinutes": 60,
    "priceCents": 120000,
    "en": {
      "name": "Teeth whitening",
      "description": "Gentle in-clinic whitening, planned around your sensitivity and the result you want.",
      "details": [
        "Professional whitening lightens the natural colour of your teeth safely, under supervision.",
        "We check your teeth and gums first, agree a realistic shade with you, and plan around any sensitivity."
      ],
      "expect": [
        "A check that whitening is right for you",
        "Your starting shade recorded",
        "Protection for your gums during treatment",
        "Advice on keeping the result"
      ]
    },
    "pl": {
      "name": "Wybielanie zębów",
      "description": "Delikatne wybielanie w gabinecie, zaplanowane z myślą o wrażliwości zębów i efekcie, jakiego oczekujesz.",
      "details": [
        "Profesjonalne wybielanie bezpiecznie rozjaśnia naturalny kolor zębów pod kontrolą specjalisty.",
        "Najpierw sprawdzamy zęby i dziąsła, ustalamy z Tobą realny odcień i planujemy zabieg z uwzględnieniem nadwrażliwości."
      ],
      "expect": [
        "Sprawdzenie, czy wybielanie jest dla Ciebie odpowiednie",
        "Zapisanie wyjściowego odcienia zębów",
        "Ochrona dziąseł podczas zabiegu",
        "Wskazówki, jak utrzymać efekt"
      ]
    }
  },
  {
    "slug": "veneers",
    "durationMinutes": 60,
    "priceCents": 160000,
    "en": {
      "name": "Porcelain veneers",
      "description": "Thin porcelain shells that reshape chipped, worn or uneven front teeth. Price per tooth.",
      "details": [
        "Veneers are thin porcelain shells bonded to the front of teeth to change their shape, colour or length.",
        "We plan them with you, show you a preview before anything is made, and remove as little natural tooth as possible."
      ],
      "expect": [
        "A consultation about the result you want",
        "A preview of the planned shape and shade",
        "Preparation and impressions or a digital scan",
        "Fitting at a second visit"
      ]
    },
    "pl": {
      "name": "Licówki porcelanowe",
      "description": "Cienkie porcelanowe nakładki, które zmieniają kształt ukruszonych, startych lub nierównych zębów przednich. Cena za ząb.",
      "details": [
        "Licówki to cienkie porcelanowe nakładki przyklejane do przedniej powierzchni zębów, które zmieniają ich kształt, kolor lub długość.",
        "Planujemy je razem z Tobą, pokazujemy podgląd efektu, zanim cokolwiek powstanie, i usuwamy jak najmniej naturalnej tkanki zęba."
      ],
      "expect": [
        "Konsultacja dotycząca oczekiwanego efektu",
        "Podgląd planowanego kształtu i odcienia",
        "Przygotowanie zębów oraz wyciski lub skan cyfrowy",
        "Osadzenie licówek podczas drugiej wizyty"
      ]
    }
  },
  {
    "slug": "implants",
    "durationMinutes": 60,
    "priceCents": 25000,
    "en": {
      "name": "Implant consultation",
      "description": "A clear assessment of whether implants suit you, with costs and timings in writing.",
      "details": [
        "An implant replaces a missing tooth with a titanium post and a crown. This first visit is about whether it is the right choice for you.",
        "We examine the area, take the imaging we need, and give you the treatment plan, costs and timings in writing. There is no obligation to go ahead."
      ],
      "expect": [
        "An examination of the gap and the surrounding teeth",
        "Imaging to assess the bone",
        "An honest discussion of the alternatives",
        "A written plan with costs and timings"
      ]
    },
    "pl": {
      "name": "Konsultacja implantologiczna",
      "description": "Rzetelna ocena, czy implanty są dla Ciebie odpowiednie, z kosztami i harmonogramem na piśmie.",
      "details": [
        "Implant zastępuje brakujący ząb tytanowym wszczepem i koroną. Ta pierwsza wizyta służy ocenie, czy to właściwy wybór dla Ciebie.",
        "Badamy to miejsce, wykonujemy potrzebne obrazowanie i przekazujemy na piśmie plan leczenia, koszty i harmonogram. Wizyta nie zobowiązuje do dalszego leczenia."
      ],
      "expect": [
        "Badanie luki i sąsiednich zębów",
        "Obrazowanie w celu oceny kości",
        "Szczera rozmowa o rozwiązaniach alternatywnych",
        "Pisemny plan z kosztami i harmonogramem"
      ]
    }
  },
  {
    "slug": "emergency",
    "durationMinutes": 30,
    "priceCents": 25000,
    "en": {
      "name": "Urgent appointment",
      "description": "Toothache, a broken tooth or swelling. We keep time free every day for urgent care.",
      "details": [
        "Toothache, a broken tooth, a lost filling or swelling: we keep time free every day we are open for urgent problems.",
        "The aim of this visit is to find the cause and get you out of pain. If you need further treatment, we plan it with you."
      ],
      "expect": [
        "A focused examination of the problem",
        "An X-ray if it is needed",
        "Treatment to relieve pain where possible",
        "A clear plan for any follow-up"
      ]
    },
    "pl": {
      "name": "Wizyta pilna",
      "description": "Ból zęba, złamany ząb lub obrzęk. Codziennie rezerwujemy czas na pilne przypadki.",
      "details": [
        "Ból zęba, złamany ząb, wypadnięte wypełnienie lub obrzęk: w każdy dzień, w który jesteśmy otwarci, rezerwujemy czas na pilne problemy.",
        "Celem tej wizyty jest znalezienie przyczyny i uśmierzenie bólu. Jeśli potrzebne będzie dalsze leczenie, zaplanujemy je razem z Tobą."
      ],
      "expect": [
        "Badanie skupione na problemie",
        "Zdjęcie RTG, jeśli jest potrzebne",
        "Leczenie łagodzące ból, gdy to możliwe",
        "Jasny plan dalszego postępowania"
      ]
    }
  }
];

// ISO day of week (1 = Monday), clinic wall-clock time. null = closed.
const seedHours: { dayOfWeek: number; opens: string | null; closes: string | null }[] = [
  { dayOfWeek: 1, opens: "08:00", closes: "18:00" },
  { dayOfWeek: 2, opens: "08:00", closes: "18:00" },
  { dayOfWeek: 3, opens: "10:00", closes: "20:00" },
  { dayOfWeek: 4, opens: "08:00", closes: "18:00" },
  { dayOfWeek: 5, opens: "08:00", closes: "16:00" },
  { dayOfWeek: 6, opens: "09:00", closes: "13:00" },
  { dayOfWeek: 7, opens: null, closes: null },
];

const updateDay = ({ dayOfWeek, opens, closes }: (typeof seedHours)[number]) =>
  db
    .update(workingHours)
    .set({ opens, closes })
    .where(eq(workingHours.dayOfWeek, dayOfWeek))
    .returning({ dayOfWeek: workingHours.dayOfWeek });

/*
 * Insert-only: rows that already exist are left as they are, so re-seeding never overwrites what the
 * clinic changed. Missing services and translations are added; opening hours are filled only while
 * every day is still closed (a fresh database straight from migration 0001).
 */
async function main() {
  const inserted = await db
    .insert(services)
    .values(seedServices.map((s, i) => ({ ...s, sortOrder: (i + 1) * 10 })))
    .onConflictDoNothing({ target: services.slug })
    .returning({ id: services.id });
  const rows = await db
    .select({ id: services.id, slug: services.slug })
    .from(services)
    .where(inArray(services.slug, seedServices.map((s) => s.slug)));
  const idBySlug = new Map(rows.map((r) => [r.slug, r.id]));

  const translations = await db
    .insert(serviceTranslations)
    .values(
      seedServices.flatMap((s) => locales.map((locale) => ({ serviceId: idBySlug.get(s.slug)!, locale, ...s[locale] }))),
    )
    .onConflictDoNothing({ target: [serviceTranslations.serviceId, serviceTranslations.locale] })
    .returning({ serviceId: serviceTranslations.serviceId });

  // The 7 working_hours rows already exist (migration 0001); they are only ever updated.
  const week = await db.select({ opens: workingHours.opens }).from(workingHours);
  if (week.length !== 7) throw new Error(`Expected 7 working_hours rows, found ${week.length}. Run db:migrate first.`);
  let filledDays = 0;
  if (week.every((day) => day.opens === null)) {
    const [first, ...rest] = seedHours.map(updateDay);
    const hours = await db.batch([first, ...rest]);
    filledDays = hours.flat().length;
  }
  console.log(
    `Added ${inserted.length} services, ${translations.length} translations, ${filledDays} working days (existing rows kept).`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
