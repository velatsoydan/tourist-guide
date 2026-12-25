import type { City, Interest, PlacesSource } from '../../../shared/types.ts';

export interface Place {
  id: string;
  city: City;
  name: string;
  lat: number;
  lng: number;
  interests: Interest[];
  cost: number;
  open: number;
  close: number;
  closedDays: number[];
  duration: number;
  popularity: number;
  fact: string;
  photoUrl?: string | null;
  address?: string | null;
  rating?: number | null;
  category?: string | null;
  source?: PlacesSource;
}

export interface CityMeta {
  cityKey: string;
  displayName: string;
  center: { lat: number; lng: number };
  source: PlacesSource;
}

export function normalizeCityKey(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/ı/g, 'i')
    .replace(/İ/gi, 'i')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const sameCity = (a: string, b: string): boolean => normalizeCityKey(a) === normalizeCityKey(b);

const h = (hours: number, minutes = 0) => hours * 60 + minutes;
const p = (
  city: City, id: string, name: string, lat: number, lng: number, interests: Interest[], cost: number,
  open: number, close: number, closedDays: number[], duration: number, popularity: number, fact: string,
): Place => ({ city, id, name, lat, lng, interests, cost, open, close, closedDays, duration, popularity, fact, category: interests[0] ?? 'sight', source: 'curated' });

/** Costs (EUR), opening hours and closed days are sample values for the prototype. */
export const PLACES: Place[] = [
  p('istanbul', 'hagia-sophia', 'Hagia Sophia', 41.0086, 28.9802, ['history', 'art'], 25, h(9), h(19), [], 75, 5, 'Built in 537 under Emperor Justinian I. It has served as a church, a mosque, a museum, and a mosque again.'),
  p('istanbul', 'topkapi', 'Topkapı Palace', 41.0115, 28.9834, ['history', 'art'], 40, h(9), h(18), [2], 150, 5, 'Construction began in 1459 under Mehmed II. It was the home of the Ottoman sultans for about four centuries.'),
  p('istanbul', 'cistern', 'Basilica Cistern', 41.0084, 28.9779, ['history'], 25, h(9), h(20), [], 45, 5, 'An underground water reservoir from the 6th century. Two of its columns stand on carved Medusa heads.'),
  p('istanbul', 'blue-mosque', 'Blue Mosque', 41.0054, 28.9768, ['history', 'art'], 0, h(9), h(18), [], 45, 5, 'Completed in 1616 under Sultan Ahmed I. It is famous for its six minarets and blue İznik tiles.'),
  p('istanbul', 'archaeology', 'Istanbul Archaeology Museums', 41.0117, 28.9814, ['history', 'art'], 15, h(9), h(18), [], 90, 3, 'Opened in 1891. The Alexander Sarcophagus is its best-known object.'),
  p('istanbul', 'gulhane', 'Gülhane Park', 41.0131, 28.9811, ['nature'], 0, h(7), h(22), [], 40, 3, 'Once the outer garden of Topkapı Palace, now a public park.'),
  p('istanbul', 'grand-bazaar', 'Grand Bazaar', 41.0107, 28.9681, ['shopping', 'history'], 0, h(9), h(18), [0], 75, 5, 'One of the oldest and largest covered markets in the world. It dates back to the 15th century.'),
  p('istanbul', 'spice-bazaar', 'Spice Bazaar', 41.0165, 28.9706, ['shopping', 'food'], 0, h(9), h(19), [], 40, 4, 'Built in the 1660s. Its rents once supported the New Mosque next to it.'),
  p('istanbul', 'suleymaniye', 'Süleymaniye Mosque', 41.0162, 28.9640, ['history', 'views', 'art'], 0, h(9), h(18), [], 50, 4, 'Completed in 1557 by the architect Mimar Sinan for Suleiman the Magnificent.'),
  p('istanbul', 'eminonu-fish', 'Eminönü fish sandwich', 41.0172, 28.9722, ['food'], 8, h(10), h(22), [], 35, 3, 'Grilled fish in bread is a classic snack by the Golden Horn.'),
  p('istanbul', 'ferry', 'Bosphorus ferry tour', 41.0176, 28.9735, ['views', 'nature'], 10, h(10), h(18), [], 100, 5, 'The Bosphorus separates Europe and Asia and connects the Black Sea with the Sea of Marmara.'),
  p('istanbul', 'galata-tower', 'Galata Tower', 41.0256, 28.9741, ['views', 'history'], 30, h(9), h(22), [], 50, 5, 'Built by the Genoese in 1348. From the top you can see the Golden Horn and the old city.'),
  p('istanbul', 'karakoy', 'Karaköy cafés', 41.0227, 28.9768, ['food', 'art'], 12, h(9), h(22), [], 50, 3, 'An old port district, now known for its cafés, galleries and baklava shops.'),
  p('istanbul', 'modern', 'Istanbul Modern', 41.0262, 28.9830, ['art'], 15, h(10), h(18), [1], 90, 4, 'Opened in 2004 as a museum of modern art. Its current building by the Bosphorus opened in 2023.'),
  p('istanbul', 'istiklal', 'İstiklal Avenue', 41.0339, 28.9778, ['shopping', 'food'], 0, h(8), h(23), [], 60, 4, 'A pedestrian street with a historic red tram, old arcades and many shops.'),
  p('istanbul', 'pera', 'Pera Museum', 41.0319, 28.9751, ['art'], 8, h(10), h(19), [1], 70, 3, 'Opened in 2005. "The Tortoise Trainer" by Osman Hamdi Bey is its most famous painting.'),
  p('istanbul', 'innocence', 'Museum of Innocence', 41.0309, 28.9797, ['art'], 12, h(10), h(18), [1], 60, 3, 'Created by the writer Orhan Pamuk as a companion to his novel of the same name.'),
  p('istanbul', 'dolmabahce', 'Dolmabahçe Palace', 41.0391, 29.0005, ['history', 'art'], 35, h(9), h(17), [1], 120, 4, 'Built between 1843 and 1856. Atatürk died here on 10 November 1938.'),
  p('istanbul', 'ortakoy', 'Ortaköy waterfront', 41.0475, 29.0270, ['views', 'food'], 7, h(10), h(23), [], 50, 4, 'A lively square with a waterside mosque. Stuffed baked potato, kumpir, is the local favorite.'),
  p('istanbul', 'kariye', 'Kariye (Chora)', 41.0312, 28.9391, ['history', 'art'], 20, h(9), h(18), [5], 60, 4, 'Known for its Byzantine mosaics and frescoes from the 14th century.'),
  p('istanbul', 'balat', 'Balat streets', 41.0290, 28.9487, ['history', 'art', 'views'], 0, h(9), h(20), [], 75, 4, 'A historic neighborhood of steep streets and colorful houses near the Golden Horn.'),
  p('istanbul', 'pierre-loti', 'Pierre Loti Hill', 41.0537, 28.9339, ['views', 'nature'], 5, h(9), h(23), [], 50, 3, 'Named after the French writer Pierre Loti. The hill looks over the Golden Horn.'),
  p('istanbul', 'koc', 'Rahmi M. Koç Museum', 41.0424, 28.9490, ['history'], 12, h(10), h(17), [1], 100, 3, 'A museum of transport, industry and communication in an old anchor foundry and shipyard.'),
  p('istanbul', 'kadikoy', 'Kadıköy market', 40.9903, 29.0255, ['food', 'shopping'], 12, h(9), h(21), [], 70, 4, 'A busy food market on the Asian side with fish shops, pickles, coffee and small restaurants.'),
  p('istanbul', 'moda', 'Moda seaside', 40.9790, 29.0250, ['nature', 'views'], 0, h(7), h(23), [], 60, 3, 'A seaside park on the Asian side where people gather to watch the sunset.'),
  p('istanbul', 'uskudar', 'Üsküdar shore', 41.0267, 29.0150, ['views', 'history'], 0, h(8), h(23), [], 45, 3, 'The shore has several Ottoman mosques and a clear view of the old city.'),
  p('istanbul', 'maidens-tower', "Maiden's Tower", 41.0211, 29.0041, ['views', 'history'], 27, h(9, 30), h(18), [], 60, 4, 'A small tower on an islet at the entrance of the Bosphorus, with many legends about it.'),
  p('istanbul', 'camlica', 'Çamlıca Hill', 41.0275, 29.0688, ['nature', 'views'], 0, h(8), h(23), [], 50, 3, 'One of the highest points of Istanbul, with a view over both continents.'),
  p('istanbul', 'rumeli', 'Rumeli Fortress', 41.0847, 29.0561, ['history', 'views'], 10, h(9), h(18), [1], 70, 3, 'Built in 1452 by Mehmed II, one year before the conquest of the city.'),
  p('istanbul', 'emirgan', 'Emirgan Park', 41.1086, 29.0537, ['nature'], 0, h(7), h(22), [], 70, 3, 'A large park by the Bosphorus, famous for its tulips in April.'),
  p('izmir', 'clock-tower', 'Konak Clock Tower', 38.4189, 27.1287, ['history', 'views'], 0, h(8), h(23), [], 25, 5, 'Built in 1901 for the 25th year of Sultan Abdülhamid II on the throne. It has become the symbol of Izmir.'),
  p('izmir', 'kemeralti', 'Kemeraltı Bazaar', 38.4201, 27.1330, ['shopping', 'food', 'history'], 10, h(9), h(19), [0], 90, 5, 'A large historic market that grew around the old inner harbor. Small streets hold shops, mosques, synagogues and coffee houses.'),
  p('izmir', 'kizlaragasi', 'Kızlarağası Han', 38.4192, 27.1325, ['shopping', 'history'], 5, h(9), h(19), [0], 40, 4, 'An Ottoman caravanserai from 1744. Traders once slept above their goods here; now it is known for crafts and Turkish coffee.'),
  p('izmir', 'agora', 'Agora of Smyrna', 38.4186, 27.1388, ['history'], 8, h(8, 30), h(17, 30), [], 60, 4, 'The market square of ancient Smyrna. It was rebuilt after an earthquake in 178 AD with the support of Emperor Marcus Aurelius.'),
  p('izmir', 'kadifekale', 'Kadifekale', 38.4136, 27.1440, ['history', 'views'], 0, h(9), h(20), [], 50, 3, 'The hilltop castle of the city, first built in the Hellenistic period. The walls look over the whole gulf.'),
  p('izmir', 'asansor', 'Asansör', 38.4110, 27.1205, ['views', 'history'], 0, h(8), h(23), [], 40, 4, 'A lift tower from 1907, built by Nesim Levi so that people did not have to climb the steep steps between two streets.'),
  p('izmir', 'kordon', 'Kordon promenade', 38.4330, 27.1380, ['nature', 'views', 'food'], 12, h(7), h(23, 30), [], 70, 5, 'A long green promenade by the gulf where people sit on the grass and watch the sunset.'),
  p('izmir', 'ataturk-museum', 'Atatürk Museum', 38.4327, 27.1392, ['history'], 0, h(8, 30), h(17, 30), [1], 40, 3, 'A 19th-century house on the Kordon where Atatürk stayed during his visits to Izmir.'),
  p('izmir', 'izmir-archaeology', 'Izmir Archaeology Museum', 38.4148, 27.1282, ['history', 'art'], 8, h(8, 30), h(17, 30), [1], 70, 3, 'Holds finds from Smyrna, Ephesus and other ancient cities of the Aegean region.'),
  p('izmir', 'kulturpark', 'Kültürpark', 38.4280, 27.1445, ['nature', 'art'], 0, h(7), h(23), [], 50, 3, 'A large city park opened in 1936 on land burned in the 1922 fire. It has long hosted the Izmir International Fair.'),
  p('izmir', 'alsancak', 'Alsancak streets', 38.4372, 27.1430, ['food', 'shopping', 'art'], 14, h(9), h(23), [], 70, 4, 'A lively district with old Levantine houses, cafés, bookshops and bars.'),
  p('izmir', 'karsiyaka', 'Karşıyaka by ferry', 38.4553, 27.1202, ['views', 'food', 'shopping'], 9, h(9), h(22), [], 80, 4, 'The ferry crosses the gulf to Karşıyaka, a district known for its busy shopping street and its waterfront.'),
  p('izmir', 'bostanli', 'Bostanlı sunset deck', 38.4567, 27.0985, ['views', 'nature'], 0, h(8), h(23, 30), [], 50, 4, 'Wide wooden steps by the sea, built as a public place to watch the sunset.'),
  p('izmir', 'ephesus', 'Ephesus', 37.9395, 27.3417, ['history', 'art'], 40, h(8), h(18), [], 150, 5, 'One of the great cities of the ancient world and a UNESCO World Heritage Site since 2015. The facade of the Library of Celsus is its best-known sight.'),
];

export const placeById = new Map<string, Place>(PLACES.map((x) => [x.id, x]));

const dynamicCities = new Map<string, { places: Place[]; meta: CityMeta }>();

export const DEFAULT_CITY_META: Record<string, CityMeta> = {
  istanbul: { cityKey: 'istanbul', displayName: 'Istanbul', center: { lat: 41.025, lng: 28.99 }, source: 'curated' },
  izmir: { cityKey: 'izmir', displayName: 'Izmir', center: { lat: 38.428, lng: 27.13 }, source: 'curated' },
};

export function registerCityPlaces(city: string, places: Place[], meta: CityMeta): void {
  const key = normalizeCityKey(city);
  dynamicCities.set(key, { places, meta });
  for (const place of places) placeById.set(place.id, place);
}

export function getCityMeta(city: string): CityMeta | undefined {
  const key = normalizeCityKey(city);
  return dynamicCities.get(key)?.meta ?? DEFAULT_CITY_META[key];
}

export function placesOf(city: string): Place[] {
  const key = normalizeCityKey(city);
  const dynamic = dynamicCities.get(key);
  if (dynamic) return dynamic.places;
  return PLACES.filter((x) => normalizeCityKey(x.city) === key);
}

export function hasCuratedCity(city: string): boolean {
  const key = normalizeCityKey(city);
  return PLACES.some((x) => normalizeCityKey(x.city) === key);
}
