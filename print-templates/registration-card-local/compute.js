const LOCAL_LOCALE_KEY = 'REGISTRATION_CARD_LOCAL_LOCALE';
const LOCALE_PATTERN = /^[a-zA-Z]{2,8}(-[a-zA-Z0-9]{2,8})*$/;

module.exports = {
  compute: async function ({ context, resolved, fhirPath, translate }) {
    const patientBundle = resolved?.patient;
    const profile = resolved?.patientProfile;
    const person = profile?.patient?.person;

    // The card language is configured in the template i18n (always read from en.json), not taken from the UI locale.
    const configuredLocale = translate(LOCAL_LOCALE_KEY, 'en');
    const localeCode = LOCALE_PATTERN.test(configuredLocale) ? configuredLocale : 'en';
    const t = (key) => translate(key, localeCode);

    const attributes = {};
    (person?.attributes ?? []).forEach((attribute) => {
      const name = attribute?.attributeType?.display ?? attribute?.attributeType?.name;
      const value = attribute?.value;
      attributes[name] = (value && typeof value === 'object' ? value.display : value) ?? '';
    });

    // Per name component: local-script attribute first, then the regular name (legacy fullNameLocal behaviour).
    const regularName = person?.preferredName;
    const patientName = [
      ['givenNameLocal', regularName?.givenName],
      ['middleNameLocal', regularName?.middleName],
      ['familyNameLocal', regularName?.familyName],
    ]
      .map(([localAttribute, regular]) => String(attributes[localAttribute] ?? '').trim() || String(regular ?? '').trim())
      .filter(Boolean)
      .join(' ');

    const genderCode = String(person?.gender ?? fhirPath(patientBundle, "Bundle.entry.first().resource.gender") ?? '')
      .charAt(0)
      .toUpperCase();
    const genderKey = `GENDER_${genderCode}`;
    const genderLabel = t(genderKey);

    return {
      localeCode,
      patientId: fhirPath(patientBundle, "Bundle.entry.first().resource.identifier.where(use = 'official').first().value") ?? '',
      patientName,
      age: formatAge(person?.birthdate, t),
      gender: genderCode ? (genderLabel === genderKey ? genderCode : genderLabel) : '',
      relative: attributes.primaryRelative ?? '',
      village: fhirPath(patientBundle, "Bundle.entry.first().resource.address.first().city") ?? '',
      district: fhirPath(patientBundle, "Bundle.entry.first().resource.address.first().district") ?? '',
      registrationDate: formatDate(profile?.patient?.auditInfo?.dateCreated, localeCode),
      photoUrl: `/openmrs/ws/rest/v1/patientImage?patientUuid=${context.patientUuid}`,
    };
  },
};

function formatDate(value, locale) {
  const date = value ? new Date(value) : null;
  if (!date || isNaN(date.getTime())) return '';
  try {
    const month = date.toLocaleDateString(locale, { month: 'long' });
    return `${String(date.getDate()).padStart(2, '0')} ${month} ${date.getFullYear()}`;
  } catch {
    return String(value).slice(0, 10);
  }
}

// Same day/month/year thresholds as the standard card's age filter, with units from the card's i18n.
function formatAge(birthDate, t) {
  const birth = birthDate ? new Date(birthDate) : null;
  if (!birth || isNaN(birth.getTime())) return '';
  const now = new Date();
  const days = Math.floor((now.getTime() - birth.getTime()) / 86400000);
  const months =
    (now.getFullYear() - birth.getFullYear()) * 12 +
    now.getMonth() -
    birth.getMonth() -
    (now.getDate() < birth.getDate() ? 1 : 0);
  if (days < 30) return `${days} ${t('AGE_UNIT_DAY')}`;
  if (months < 24) return `${months} ${t('AGE_UNIT_MONTH')}`;
  return `${Math.floor(months / 12)} ${t('AGE_UNIT_YEAR')}`;
}
