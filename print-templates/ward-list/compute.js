/*
 * Ward list (Bed Management): the room's patient list as a printable table.
 *
 * Two ways to supply the rows, so the template works whichever route the app takes:
 *  1. client data (preferred): the app sends `data.rows` and `data.headings` from the rows it displays,
 *     so the paper follows the on-screen order;
 *  2. server fetch: with no `data.rows`, the `sqlRows` source in data-config.json calls the site's
 *     SQL handler with the room name (the same handler the screen uses).
 *
 * Context expected: wardName, roomName, handler (sql search handler), optional columns (comma list),
 * occupiedBeds/totalBeds. Data expected: rows, headings, wardName, roomName, date, occupancy, labels.
 */
const DEFAULT_LABELS = {
  title: 'Bed Management',
  moduleLabel: 'IPD',
  wardLabel: 'Ward name',
  roomLabel: 'Room',
  dateLabel: 'Date',
  occupancyLabel: 'Occupancy',
  occupiedLabel: 'Occupied',
};

// dd-MMM-yyyy, the legacy format (Bahmni.Common.Util.DateUtil "DD-MMM-YYYY"). Intl keeps the shape on any host
// (the locale is pinned; the machine locale must not change a printed document) and needs no month table.
const legacyDate = () =>
  new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  })
    .format(new Date())
    .replace(/ /g, '-');

const cellText = (value) => {
  if (value === null || value === undefined) return '';
  return String(value);
};

// Legacy isEmptyRow: a row whose heading cells are all empty is not printed.
const isEmptyRow = (row, headings) =>
  headings.every((heading) => cellText(row[heading]) === '');

module.exports = {
  compute: async function ({ context, data, resolved, ValidationError }) {
    const sourceRows = Array.isArray(data && data.rows)
      ? data.rows
      : Array.isArray(resolved && resolved.sqlRows)
        ? resolved.sqlRows
        : null;
    if (!sourceRows) {
      throw new ValidationError('rows are required');
    }

    const configuredColumns = String((context && context.columns) || '')
      .split(',')
      .map((column) => column.trim())
      .filter(Boolean);

    const headings =
      Array.isArray(data && data.headings) && data.headings.length > 0
        ? data.headings
        : configuredColumns.length > 0
          ? configuredColumns
          : sourceRows.length > 0
            ? Object.keys(sourceRows[0])
            : [];

    const rows = sourceRows
      .filter((row) => !isEmptyRow(row, headings))
      .map((row) => headings.map((heading) => cellText(row[heading])));

    const totalBeds = Number((context && context.totalBeds) || 0);
    const occupiedBeds = Number((context && context.occupiedBeds) || 0);

    return {
      title: (data && data.labels && data.labels.title) || DEFAULT_LABELS.title,
      labels: { ...DEFAULT_LABELS, ...((data && data.labels) || {}) },
      moduleLabel:
        (data && data.labels && data.labels.moduleLabel) || DEFAULT_LABELS.moduleLabel,
      wardName: (data && data.wardName) || (context && context.wardName) || '',
      roomName: (data && data.roomName) || (context && context.roomName) || '',
      locationLine: [
        (data && data.wardName) || (context && context.wardName) || '',
        (data && data.roomName) || (context && context.roomName) || '',
      ]
        .filter(Boolean)
        .join(' – '),
      date: (data && data.date) || legacyDate(),
      occupancy:
        (data && data.occupancy) ||
        (totalBeds > 0 ? `${occupiedBeds}/${totalBeds}` : ''),
      headings: headings.map((heading) => cellText(heading)),
      rows,
      hasRows: rows.length > 0,
    };
  },
};
