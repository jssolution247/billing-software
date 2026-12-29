function toMysqlDate(rawDate) {
    if (!rawDate) return null;
    if (typeof rawDate === 'string' && rawDate.includes('/')) {
        const parts = rawDate.split('/');
        if (parts.length === 3) {
            return `${parts[2]}-${parts[1]}-${parts[0]}`;
        }
    }
    return rawDate;
}

// "YYYY-MM-DD" (or "DD/MM/YYYY") -> Date at 12:00 UTC.
// Noon UTC keeps the same calendar day in India and on the server, so the
// date the user picks is the date shown in lists, reports and prints.
function parseBillDate(rawDate) {
    const value = String(toMysqlDate(rawDate) || '').trim().slice(0, 10);
    const date = new Date(`${value}T12:00:00.000Z`);
    if (
        !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
        Number.isNaN(date.getTime()) ||
        date.toISOString().slice(0, 10) !== value
    ) {
        const error = new Error('Please select a valid bill date');
        error.status = 400;
        throw error;
    }
    return date;
}

module.exports = { toMysqlDate, parseBillDate };
