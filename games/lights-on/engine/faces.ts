// The townspeople's portraits (E-213): sixteen in people.webp, women 0 to 7, men 8 to 15, each at a table once. A player
// starts with one that goes with their name, if the name is a common one; any other name gets any portrait. Nothing about
// it is kept or said, and everybody can take another portrait on their phone.
import { FACES, isWoman } from "../assets/portraits.js";
import type { Chance } from "./game.ts";

export { FACES };
const ALL = Array.from({ length: FACES }, (_, i) => i), WOMEN = ALL.filter(isWoman), MEN = ALL.filter((f) => !isWoman(f));
const words = (s: string) => new Set(s.trim().split(/\s+/));
/** The platform's own names for AI players (games-service D-081): "Mia (AI)". */
const AI_WOMEN = words("anna bea cleo emma ida lena lisa mia nora rosa sara zoe"), AI_MEN = words("ben bob finn jack leo max noah otto paul sam tom theo");
// Common first names, without accents. Names used for both (Alex, Andrea, Jean, Kim, Robin, Sam …) are left out on purpose.
const NAMES_W = words(`
  abigail ada adele agatha agnes aisha alejandra alexandra alice alicia alina amalia amanda amelia amelie amina amy ana anastasia angela angelika
  anita anja anke ann anna anne annette annika antje antonia ariane astrid audrey aurelie aurora ava barbara beate beatrice beatrix beatriz bea bella
  bettina betty bianca birgit bridget brigitte brittany carla carmen carol carolina caroline carolyn catalina catherine cecilia celine charlotte chiara
  chloe christa christiane christina christine cindy clara claudia clemence cleo colette concepcion corinna cornelia cristina cynthia dagmar daniela
  daphne deborah debra delphine denise diana diane dolores donna dora doris dorothea dorothy ebba edith eileen elaine elena eleanor eleonora elfriede
  elisa elisabeth elise elizabeth elke ella ellen eloise elsa elsbeth emilia emilie emily emma erica erika esmeralda esperanza estelle esther eva eve
  evelyn fatima felicitas fiona florence franziska frida frieda friederike gabriela gerda gertrud gesine ginger gina giovanna gisela giulia gloria grace
  greta gudrun hanna hannah hannelore heather hedwig heidi heike helen helena helene helga henriette hilda hildegard ida ilse ina ines inge ingeborg ingrid
  irene iris irina irma isabel isabella isabelle isla ivy jacqueline jana jane janet janice janina jasmin jasmine jeanne jeannette jennifer jenny jessica
  joan joanna johanna josefine josephine joyce juana judith judy julia juliana julianne julie juliet juliette jutta karen karin karla katarina katharina
  katherine kathleen kathrin kathryn katie katja katrin kerstin kirsten klara kristin kristina lara larissa laura lea leah leila lena leonie leonor leticia
  lieselotte lilian lillian lilly lily lina linda linh lisa liselotte lola lorena louisa louise lucia lucie lucy luisa luise lydia maddalena madeleine
  magdalena maja manon manuela margaret margarete margarita margot margret maria mariana marianne marie marina marisol marlene marta martha martina
  mary mathilda mathilde matilda maya mei melanie melissa mercedes mia michaela michelle mila milena miriam moira molly mona monica monika monique nadia
  nadine nadja nancy natalia natalie natasha nathalie nele nina nora noemi odile olga olivia ottilie paloma pamela patricia paula pauline penelope petra
  phoebe pia pilar priya rachel ramona raquel rebecca regina renate rita rocio romy rosa rosalie rosario rose rosemarie rosemary roswitha ruby ruth sabine
  sabrina samantha sandra sara sarah selma sharon sheila sibylle sigrid silke silvia simona sofia solange sonia sonja sophia sophie stefanie stella stephanie
  susan susana susanna susanne suzanne svenja sybille sylvia sylvie tamara tanja tatjana teresa thea theresa theresia therese tina trudy ulrike ursula uta ute
  valentina valeria valerie vanessa vera veronica veronika veronique victoria viktoria violet violetta virginia virginie viviane waltraud wendy wiebke wilma
  xenia yasmin yolanda yvette yvonne zoe`);
const NAMES_M = words(`
  aaron abdul abraham achim adam adrian adolfo ahmed alan albert alberto albrecht aldo alejandro alessandro alexander alexandre alexandros alfonso alfred
  alfredo ali alois alvaro anders andreas andres andrew angus anthony antoine anton antonio armin arne arnold arthur arturo august axel baptiste barry
  bastian ben benedikt benjamin benno bernard bernardo bernd bernhard bertram bill bjorn bob boris brandon brian bruce bruno burkhard carl carlos carsten
  cedric cesar charles christian christoph christophe christopher claus clemens clement colin connor craig curt cyril damien daniel dario dave david dennis derek
  detlef didier diego dieter dietmar dietrich dirk dmitri dominik donald douglas duncan eberhard eckhard edgar edmund eduardo edward edwin egon elias emil
  emilio emmanuel enrico enrique erich erik ernst etienne eugen eugene fabian fabien fabio federico felipe felix ferdinand fernando finn florian francesco
  francisco francois frank frans franz fred frederic frederick friedrich fritz gabriel gareth gary geoffrey georg george georges gerald gerard gerd gerhard
  gernot gianni gilbert giovanni giuseppe gonzalo gordon graham greg gregor gregory guido guillaume guillermo gunnar gunter gunther gustav guy hannes hans harald
  harold harry hartmut hassan hector heiko heiner heinrich heinz helmut hendrik henri henrik henry herbert hermann holger horst howard hubert hugo ian ibrahim
  ignacio igor ivan jack jacob jacques jaime jakob james jason javier jeff jeffrey jens jeremy jerome jerry jesus jim joachim joaquin jochen joe joel johann
  johannes john jonas jonathan jorg jorge jose josef joseph joshua juan julian julien julio jurgen justin kaspar karl karsten kenneth kevin klaus konrad
  konstantin kurt lars laurent lawrence lennart leo leon leonard leonardo leonhard leopold lorenz lorenzo louis luc lucas luca ludwig luigi luis lukas lutz magnus
  malte manfred manuel marc marcel marco marcos marcus mario mark markus martin marvin mateo mathias mathieu mathis matteo matthew matthias maurice mauricio max
  maximilian mehmet michael michel miguel mike mohamed mohammed moritz muhammad nathan neil nicholas nick nicolas niels nigel niklas nikolaus nils noah norbert
  norman olaf oliver olivier omar oscar oskar oswald otto pablo pascal patrick paul paulo pedro peter philip philipp philippe pierre pietro quentin rafael rainer
  ralf ralph ramon raphael raul raymond reiner reinhard remi rene ricardo richard rick robert roberto roger roland rolf roman ronald rudiger rudolf rudolph rupert
  ruben russell ryan salvador samuel santiago scott sean sebastian sebastien sergio siegfried simon stanley stefan stefano steffen stephan stephen steve steven
  stuart sven tarik ted theo theodor thierry thomas thorsten tilman tim timothy tobias todd tom tomas tristan udo ulf ulrich uwe valentin victor viktor vincent
  vincenzo vladimir volker walter warren wayne werner wilfried wilhelm will william winfried wolfgang wolfram xaver xavier yann yannick yusuf yves zacharias`);

/** The first word of a name, small and without accents. */
const first = (name: string) => name.normalize("NFD").replace(/\p{M}/gu, "").replace(/ß/g, "ss").replace(/ø/gi, "o").toLowerCase().match(/[a-z]+/)?.[0] ?? "";
/** The portraits that go with a name; every one for a name that says nothing. */
export function facesFor(name: string): number[] {
  const n = first(name), ai = /\(ai\)\s*$/i.test(name);
  if (ai && AI_WOMEN.has(n)) return WOMEN;
  if (ai && AI_MEN.has(n)) return MEN;
  const w = NAMES_W.has(n), m = NAMES_M.has(n);
  return w === m ? [...WOMEN, ...MEN] : w ? WOMEN : MEN;
}
/** A free portrait for a name: one that goes with it if there is any, else any other. */
export function faceFor(name: string, taken: number[], c: Chance): number {
  const free = (l: number[]) => l.filter((f) => !taken.includes(f));
  const from = free(facesFor(name)).length ? free(facesFor(name)) : free(ALL);
  return from[Math.floor(c.random() * from.length)] ?? 0;
}
/** Everybody's portrait at the start: names that say something first, so that the others take what is left. */
export function dealFaces(players: { seat: number; name: string }[], c: Chance): Record<string, number> {
  const out: Record<string, number> = {}, sure = (p: { name: string }) => (facesFor(p.name).length < FACES ? 0 : 1);
  for (const p of [...players].sort((a, b) => sure(a) - sure(b) || a.seat - b.seat)) out[p.seat] = faceFor(p.name, Object.values(out), c);
  return out;
}
