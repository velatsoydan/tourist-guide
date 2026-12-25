import type { Landmark } from '../../../shared/types.ts';
import { placeById } from './places.ts';

type Base = Omit<Landmark, 'cost' | 'open' | 'close' | 'closedDays' | 'city' | 'name' | 'placeId'>;

const base: Base[] = [
  { id: 'hagia-sophia', period: 'Completed in 537', story: 'Emperor Justinian I had it built in less than six years. For almost a thousand years it was the largest cathedral in the world.', etiquette: 'It is an active mosque. Cover shoulders and knees, and avoid prayer times. Women cover their hair.', hotspots: [
    { x: 50, y: 33, title: 'Main dome', text: 'About 31 meters wide. The ring of windows at its base makes it look as if it floats.' },
    { x: 14, y: 30, title: 'Minarets', text: 'Four minarets were added after 1453, when the church became a mosque.' },
    { x: 50, y: 78, title: 'Inside', text: 'Byzantine mosaics and large Ottoman calligraphy panels share the same space.' }] },
  { id: 'blue-mosque', period: 'Completed in 1616', story: 'Sultan Ahmed I built it facing Hagia Sophia. It takes its popular name from the blue tiles inside.', etiquette: 'Closed to visitors during prayers. Take off your shoes at the door. Entry is free.', hotspots: [
    { x: 8, y: 28, title: 'Six minarets', text: 'Unusual for its time. Most imperial mosques had two or four.' },
    { x: 50, y: 36, title: 'Cascading domes', text: 'Half-domes carry the weight of the main dome down to the walls.' },
    { x: 50, y: 80, title: 'İznik tiles', text: 'More than 20,000 handmade tiles cover the upper walls inside.' }] },
  { id: 'galata-tower', period: 'Built in 1348', story: 'The Genoese built it as the highest point of their walls. Later it was a prison and a fire lookout.', etiquette: 'The balcony is narrow and busy at sunset. Go early for a short queue.', hotspots: [
    { x: 50, y: 13, title: 'Conical roof', text: 'The cone was lost in a storm in the 19th century and rebuilt in the 1960s.' },
    { x: 50, y: 34, title: 'Balcony', text: 'A full circle view of the Golden Horn, the Bosphorus and the old city.' },
    { x: 50, y: 70, title: 'Stone walls', text: 'The walls are more than three meters thick at the bottom.' }] },
  { id: 'maidens-tower', period: 'Mostly 18th and 19th century', story: 'A tower has stood on this small islet since the Middle Ages. It has been a customs point, a lighthouse and a quarantine station.', etiquette: 'You reach it by boat. Check the last return time before you go.', hotspots: [
    { x: 50, y: 22, title: 'Lantern', text: 'The tower worked as a lighthouse for ships that entered the Bosphorus.' },
    { x: 50, y: 58, title: 'The legend', text: 'A story says a king kept his daughter here to protect her from a snake bite that was foretold.' },
    { x: 20, y: 82, title: 'The islet', text: 'It lies about 200 meters from the shore of Üsküdar.' }] },
  { id: 'clock-tower', period: 'Built in 1901', story: 'It marked the 25th year of Sultan Abdülhamid II on the throne. The architect was Raymond Charles Père.', etiquette: 'The square is open all day. Pigeons gather here, so keep your food closed.', hotspots: [
    { x: 50, y: 32, title: 'The clock', text: 'The clock was a gift from the German Emperor Wilhelm II.' },
    { x: 50, y: 62, title: 'Horseshoe arches', text: 'The arches and columns take ideas from North African and Andalusian buildings.' },
    { x: 24, y: 80, title: 'Fountains', text: 'Small fountains stand around the base of the tower.' }] },
  { id: 'ephesus', period: 'Library of Celsus, about 117 AD', story: 'The library was built as a tomb and monument for the Roman governor Celsus. It once held about 12,000 scrolls.', etiquette: 'There is little shade. Bring water and a hat, and wear shoes that do not slip on marble.', hotspots: [
    { x: 50, y: 20, title: 'Upper floor', text: 'The columns in the middle are larger than those at the sides, which makes the front look wider.' },
    { x: 30, y: 64, title: 'Four statues', text: 'Copies of four figures stand here. They represent wisdom, knowledge, intelligence and virtue.' },
    { x: 50, y: 84, title: 'The tomb', text: 'Celsus is buried under the library, which was unusual inside a Roman city.' }] },
];

export const LANDMARKS: Landmark[] = base.map((b) => {
  const { city, name, cost, open, close, closedDays } = placeById.get(b.id)!;
  return { ...b, placeId: b.id, city, name, cost, open, close, closedDays };
});
