// The bank names a sub-topic on every question, but very finely. These rules gather those names
// into a few groups per chapter. Within a chapter the first matching rule wins, so narrower rules
// come first. A name that matches nothing goes to "Mixed".
// Changing a rule needs a new PARSER_VERSION in scripts/sync/store.ts, so questions are regrouped.

export const MIXED = "Mixed";

type Rules = [group: string, match: RegExp][];

const CHAPTERS: [chapter: RegExp, rules: Rules][] = [
  [/probability/, [
    ["Bayes' theorem and total probability", /bayes|total probability|reverse/],
    ["Distributions and expectation", /distribution|random variable|binomial|poisson|expectation|expected|mean|variance|bernoulli|repeated|trials/],
    ["Conditional and independent events", /conditional|independen|multiplication/],
    ["Geometric and infinite trials", /geometric prob|infinite|recursion|recurrence|random walk|branching|toss/],
    ["Addition rule and events", /addition|algebra of events|events?\b|odds|complement|inclusion|set/],
    ["Classical probability", /classical|counting|dice|die\b|cards?|number|digit|selection|arrangement|drawing|balls?|replacement|derange|matri|product/],
  ]],
  [/inverse/, [
    ["Series and telescoping", /series|telescop|summation|sum of/],
    ["Domain, range and graphs", /domain|range|graph/],
    ["Equations and inequalities", /equation|inequalit|solution/],
    ["Principal values", /principal|evaluat|values?\b/],
    ["Properties and identities", /propert|identit|formula|simplif|composition|multiple|sum and difference|hyperbolic/],
  ]],
  [/trigonom/, [
    ["Triangles, heights and distances", /triangle|height|sine rule|cosine rule|circum|incircle|incentre|orthocentre|excircle|in-?radius|apollonius|median|polygon/],
    ["Series and products", /series|telescop|product|recurrence/],
    ["Inequalities", /inequalit|inequation/],
    ["Maximum, minimum and range", /maxim|minim|range|extrem|bound/],
    ["Equations and solutions", /equation|solution|interval|roots?\b/],
    ["Identities and angle formulae", /identit|angle|transformation|formula|ratio|values?\b|sum|simplif|allied|conditional/],
  ]],
  [/binomial/, [
    ["Divisibility and remainders", /divisib|remainder|integral|fractional|last (two )?digit|approximat/],
    ["Sums of coefficients", /sum|series|vandermonde|alternating|identit|telescop|propert/],
    ["Multinomial and any index", /multinomial|any index|negative|fractional index/],
    ["General and greatest term", /general term|greatest|middle|independent|term|ratio/],
    ["Coefficients", /coefficient|expansion/],
  ]],
  [/matri|determinant/, [
    ["Linear systems", /system|linear equation|consisten|homogeneous|non-?trivial|cramer/],
    ["Adjoint and inverse", /adj|inverse|invertib|singular/],
    ["Special matrices", /symmetric|orthogonal|idempotent|involutory|nilpotent|hermitian|trace|triangular|identity matri|diagonal/],
    ["Determinants", /determinant|cofactor|minor/],
    ["Matrix algebra and powers", /matri|power|cayley|polynomial|characteristic|multiplication|algebra|order|transpose|product/],
  ]],
  [/quadratic/, [
    ["Common and integer roots", /common root|integ|rational root|positive integer/],
    ["Location of roots", /location|interval|condition on roots|sign of roots/],
    ["Roots and coefficients", /relation|coefficient|symmetric|vieta|sum of|product of|power sum|newton|transform|forming/],
    ["Sign, range and extremes", /sign|range|maxim|minim|extrem|inequalit|vertex|graph/],
    ["Equations reducible to quadratic", /reducible|modulus|logarithm|exponential|greatest integer|substitution|biquadratic|reciprocal/],
    ["Nature of roots and polynomials", /nature|discriminant|real roots?|complex|repeated|polynomial|cubic|roots/],
  ]],
  [/sequence|series/, [
    ["Inequalities and means", /\bam\b|a\.m|gm\b|mean|inequalit|cauchy|bound/],
    ["Harmonic progression", /harmonic|\bhp\b|h\.p/],
    ["Special series and telescoping", /telescop|method of difference|special|sum of (squares|cubes)|exponential|logarithmic|binomial series|partial fraction|surd|radical|summation|difference seq|series/],
    ["Arithmetico-geometric", /arithmetico/],
    ["Geometric progression", /\bgp\b|g\.p|geometric/],
    ["Arithmetic progression", /\bap\b|a\.p|arithmetic/],
    ["Recurrence and other sequences", /recur|sequence|term|periodic/],
  ]],
  [/permutation|combination/, [
    ["Derangements and inclusion-exclusion", /derange|inclusion/],
    ["Distribution and groups", /distribut|group|integral solution|non-?negative|fixed sum|identical|stars/],
    ["Words and ranks", /rank|word|letter|dictionary/],
    ["Numbers and divisibility", /number formation|digit|divisor|divisib|sum of numbers|factorial|numbers/],
    ["Geometry and paths", /geometr|lattice|path|triangle|polygon|line|colou?ring/],
    ["Selections and combinations", /select|combination|subset|choos|\{\}\^/],
    ["Arrangements and counting", /arrang|permutation|circular|counting|principle|function|recurrence/],
  ]],
  [/straight line/, [
    ["Pairs of lines", /pair of|homogeni[sz]/],
    ["Centres and triangles", /centre|center|centroid|incent|orthocent|circumcent|triangle|quadrilateral|parallelogram|square|rhombus|median|altitude/],
    ["Families and concurrency", /family|concurren|intersection/],
    ["Distances, angles and images", /distance|angle|image|reflect|bisector|perpendicular|foot|parallel/],
    ["Locus", /locus|loci|transformation|shift|rotation/],
    ["Points and forms of a line", /form|slope|intercept|section|area|collinear|position|region|point|line/],
  ]],
  [/circle/, [
    ["Two circles and families", /two circles|common|radical|family|orthogonal|coaxial|touching circles/],
    ["Chords and polar", /chord|pole|polar/],
    ["Tangents and normals", /tangen|normal|director|power of/],
    ["Locus", /locus|loci/],
    ["Equation of a circle", /equation|centre|radius|parametric|diameter|position|concycl|circle touching|standard|circle|point|angle|area/],
  ]],
  [/parabola/, [
    ["Normals", /normal/],
    ["Chords", /chord/],
    ["Tangents", /tangen/],
    ["Locus", /locus|loci/],
    ["Equation, focus and directrix", /equation|focus|directrix|standard|vertex|latus|axis|identification|conic|form/],
    ["Intersections and properties", /intersect|circle|propert|reflection|area|parametric|inscribed/],
  ]],
  [/ellipse|hyperbola/, [
    ["Asymptotes and rectangular hyperbola", /asymptote|rectangular|conjugate|xy ?=/],
    ["Normals", /normal/],
    ["Chords", /chord|pole|polar/],
    ["Tangents and director circle", /tangen|director|perpendiculars? from/],
    ["Locus", /locus|loci/],
    ["Focus, eccentricity and equation", /focal|foci|focus|eccentric|latus|directrix|equation|ax[ei]s|definition|standard|parametric|auxiliary|reflection|confocal|conic/],
  ]],
  [/method.* of differentiation|^differentiation/, [
    ["Higher order derivatives", /higher|second derivative|leibniz|taylor|nth/],
    ["Inverse functions", /inverse/],
    ["Implicit, parametric and logarithmic", /implicit|parametric|logarithm|w\.?r\.?t|another|independent variable|series|continued/],
    ["Functional equations", /function(al)? (equation|relation)|defined|determinant|polynomial/],
    ["Basic rules", /rule|chain|product|quotient|first principle|simplif|standard|substitution|derivative/],
  ]],
  [/application.*derivative/, [
    ["Tangents and normals", /tangent|normal|angle between|orthogonal|sub-?tangent|sub-?normal/],
    ["Mean value theorems", /mean value|rolle|lagrange|lmvt|intermediate|cauchy/],
    ["Maxima and minima", /maxim|minim|extrem|critical|greatest|least|optimi/],
    ["Monotonicity and roots", /monoton|increas|decreas|inequalit|number of|roots|injectiv|bound/],
    ["Rate of change and approximation", /rate|motion|velocity|approximat|error/],
  ]],
  [/indefinite/, [
    ["Integration by parts", /parts|e\^?\{?x|eˣ|e\^h|d\(uv\)|product rule/],
    ["Reduction formulae", /reduction/],
    ["Partial fractions and rational", /partial|rational|x ?\+ ?1\/x|\{dx\}|quadratic/],
    ["Trigonometric integrals", /trig|sin|cos|sec|tan/],
    ["Substitution and standard forms", /substitut|standard|basic|derivative|form|recogni|irrational|surd|radical|√/],
  ]],
  [/definite|^integration/, [
    ["Limit of a sum", /sum|riemann/],
    ["Newton-Leibniz rule", /leibniz|integral function|integral equation|defined/],
    ["Inequalities and estimates", /inequalit|estimat|bound|convex/],
    ["Greatest integer and modulus", /greatest integer|modulus|fractional|piecewise|signum|max|min/],
    ["Properties and symmetry", /propert|king|odd|even|periodic|symmetr|a-x|a ?\+ ?b|\{-a\}/],
    ["Reduction and special integrals", /reduction|wallis|beta|gamma|gaussian|improper|recurr/],
    ["Evaluation and substitution", /evaluat|substitut|parts|standard|inverse|definite|integral/],
  ]],
  [/area/, [
    ["Areas with special functions", /greatest integer|modulus|max|min|signum|fractional|piecewise|trigonometric|inverse|logarithm|exponential/],
    ["Regions from inequalities", /inequalit|region/],
    ["Areas with tangents and conditions", /tangent|normal|condition|maxim|minim|bisect|differential|\bde\b|limit|function/],
    ["Parabolas, circles and conics", /parabola|circle|ellipse|hyperbola|conic/],
    ["Curves, lines and axes", /curve|line|axis|between|bounded|under|area/],
  ]],
  [/limit/, [
    ["1 to the power infinity", /1\^|infinity form|power infinity|base\^|one to the/],
    ["Greatest integer and one-sided", /greatest integer|fractional|left|right|lhl|existence|signum|modulus/],
    ["Series expansion and L'Hopital", /expansion|series|hospital|derivative/],
    ["Sequences, sums and infinity", /sequence|infinity|sum|sandwich|squeeze|riemann|recurr|n → ∞/],
    ["Finding constants and functions", /unknown|constant|parameter|defin|composite|value/],
    ["Standard and algebraic limits", /standard|algebraic|trigonometric|exponential|logarithm|rationali|indeterminate|factori|rational/],
  ]],
  [/continuity|differentiability/, [
    ["Greatest integer and fractional part", /greatest integer|fractional|gif/],
    ["Modulus and max-min functions", /modulus|max|min/],
    ["Functional equations", /functional|equation/],
    ["Differentiability", /differentia|derivative|first principle/],
    ["Continuity", /continu|discontinu|intermediate/],
  ]],
  [/statistic/, [
    ["Combined and corrected data", /combined|corrected|missing|remov|added|wrong|incorrect/],
    ["Change of origin and scale", /origin|scale|transform|effect/],
    ["Variance and deviation", /variance|deviation|dispersion|variation/],
    ["Mean, median and mode", /mean|median|mode|central|frequency|quartile/],
  ]],
  [/\bsets?\b|relation|function/, [
    ["Logarithms", /logarithm/],
    ["Inequalities and modulus", /inequalit|modulus|wavy|am-gm|am–gm/],
    ["Sets and Venn diagrams", /\bset|venn|subset|cartesian|de morgan|union|intersection/],
    ["Relations", /relation/],
    ["Domain and range", /domain|range/],
    ["One-one, onto and inverse", /one-one|onto|inject|surject|bijec|inverse|number of functions|types of functions|classification|mapping/],
    ["Composite and functional equations", /composite|composition|functional|recursive/],
    ["Periodic, even-odd and graphs", /periodic|even|odd|graph|greatest integer|fractional|symmetr|function/],
  ]],
  [/complex/, [
    ["Roots of unity and De Moivre", /unity|moivre|euler|roots of (a )?complex|nth root/],
    ["Locus and geometry", /locus|loci|region|geometr|rotation|triangle|circle|argand|conic|area|apollonius|ellipse|line/],
    ["Modulus and argument", /modul|argument|polar|unimodular|\|z/],
    ["Equations and roots", /equation|root|polynomial|quadratic/],
    ["Algebra and conjugates", /algebra|conjugate|iota|real|imaginary|powers|series|sum/],
  ]],
  [/differential equation/, [
    ["Forming equations, order and degree", /formation|order|degree/],
    ["Applications and curves", /applicat|curve|geometr|growth|decay|tangent|normal|area|rate|trajector/],
    ["Linear and Bernoulli", /linear|bernoulli|integrating/],
    ["Homogeneous", /homogeneous/],
    ["Exact differentials", /exact|d\(/],
    ["Variable separable", /separable|integral equation|integral/],
  ]],
  [/vector/, [
    ["Scalar triple product and volume", /scalar triple|box|volume|coplanar|quadruple|tetrahedron/],
    ["Vector triple product and equations", /vector triple|equation|reciprocal|resolution|solving/],
    ["Cross product and area", /cross|vector product|area/],
    ["Dot product and angles", /dot|scalar product|angle|projection|magnitude|orthogonal|perpendicular|work|cauchy/],
    ["Basics: addition, section and collinearity", /addition|section|collinear|linear|bisector|position|basis|algebra|unit|midpoint/],
  ]],
  [/three.?dimension|3.?d\b|planes?\b/, [
    ["Shortest distance and skew lines", /shortest|skew/],
    ["Image, foot and projection", /image|reflect|foot|projection/],
    ["Planes", /plane/],
    ["Lines", /line/],
    ["Direction cosines, points and distances", /direction|section|distance|coordinate|point|angle|collinear|tetrahedron|volume|area|locus|centre/],
  ]],
];

// The bank's Main and Advanced chapter names end in "(JEE ...)", which the rules ignore.
export const subtopicGroup = (chapter: string, name: string | undefined): string => {
  const title = chapter.replace(/\s*\(JEE (Main|Advanced)\)$/i, "").toLowerCase();
  const fine = (name ?? "").toLowerCase().replace(/’/g, "'");
  if (!fine || fine.startsWith("mixed")) return MIXED;
  const rules = CHAPTERS.find(([match]) => match.test(title))?.[1];
  return rules?.find(([, match]) => match.test(fine))?.[0] ?? MIXED;
};
