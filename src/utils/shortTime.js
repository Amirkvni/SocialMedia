const moment = require("moment");

function shortTime(date) {
  const duration = moment.duration(moment().diff(moment(date)));

  if (duration.asSeconds() < 60) return "now";
  if (duration.asMinutes() < 60) return `${Math.floor(duration.asMinutes())}m`;
  if (duration.asHours() < 24) return `${Math.floor(duration.asHours())}h`;
  if (duration.asDays() < 30) return `${Math.floor(duration.asDays())}d`;
  if (duration.asMonths() < 12) return `${Math.floor(duration.asMonths())}mo`;

  return `${Math.floor(duration.asYears())}y`;
}

module.exports = shortTime;
