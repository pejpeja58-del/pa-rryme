// Kontrollon një vlerë sipas data/skema.json. Mbulon vetëm rregullat që i përdor ajo skemë.

const LLOJET = {
  object: (v) => v !== null && typeof v === 'object' && !Array.isArray(v),
  array: Array.isArray,
  string: (v) => typeof v === 'string',
  null: (v) => v === null,
  integer: Number.isInteger,
};
const TE_NJOHURA = new Set(
  '$schema $id $defs $ref title description type enum const minimum pattern minLength minProperties required properties additionalProperties propertyNames items uniqueItems not if then else'.split(' '),
);

/** Lista e gabimeve si tekst; bosh do të thotë që vlera kalon. */
export function gabimet(vlera, skema, rrenja = skema, vendi = '') {
  const g = [];
  const keq = (arsyeja) => g.push(`${vendi || '/'}: ${arsyeja}`);
  const kalon = (s) => gabimet(vlera, s, rrenja, vendi).length === 0;

  for (const rregulli of Object.keys(skema)) if (!TE_NJOHURA.has(rregulli)) throw new Error(`Skema përdor "${rregulli}", që skema.js nuk e njeh.`);
  if (skema.$ref) g.push(...gabimet(vlera, skema.$ref.slice(2).split('/').reduce((s, k) => s[k], rrenja), rrenja, vendi));
  if (skema.type && ![skema.type].flat().some((t) => LLOJET[t](vlera))) {
    keq(`pritej ${[skema.type].flat().join(' ose ')}`);
    return g;
  }
  if (skema.enum && !skema.enum.includes(vlera)) keq(`"${vlera}" nuk lejohet`);
  if (Number.isInteger(vlera) && vlera < (skema.minimum ?? -Infinity)) keq('shumë i vogël');
  if ('const' in skema && skema.const !== vlera) keq(`pritej "${skema.const}"`);

  if (LLOJET.string(vlera)) {
    if (skema.pattern && !new RegExp(skema.pattern, 'u').test(vlera)) keq(`"${vlera}" nuk e ka formën e duhur`);
    if (vlera.length < (skema.minLength ?? 0)) keq('shumë e shkurtër');
  }
  if (LLOJET.array(vlera)) {
    if (skema.uniqueItems && new Set(vlera.map((v) => JSON.stringify(v))).size < vlera.length) keq('ka vlera të përsëritura');
    if (skema.items) vlera.forEach((v, i) => g.push(...gabimet(v, skema.items, rrenja, `${vendi}/${i}`)));
  }
  if (LLOJET.object(vlera)) {
    const celesat = Object.keys(vlera);
    if (celesat.length < (skema.minProperties ?? 0)) keq('bosh');
    for (const k of skema.required ?? []) if (!(k in vlera)) keq(`mungon "${k}"`);
    for (const k of celesat) {
      if (skema.propertyNames) g.push(...gabimet(k, skema.propertyNames, rrenja, `${vendi}/${k}`));
      if (skema.properties?.[k]) g.push(...gabimet(vlera[k], skema.properties[k], rrenja, `${vendi}/${k}`));
      else if (skema.additionalProperties === false) keq(`fushë e panjohur "${k}"`);
      else if (LLOJET.object(skema.additionalProperties)) g.push(...gabimet(vlera[k], skema.additionalProperties, rrenja, `${vendi}/${k}`));
    }
  }
  if (skema.not && kalon(skema.not)) keq(`"${vlera}" nuk lejohet këtu`);
  if (skema.if) {
    const dega = kalon(skema.if) ? skema.then : skema.else;
    if (dega) g.push(...gabimet(vlera, dega, rrenja, vendi));
  }
  return g;
}
