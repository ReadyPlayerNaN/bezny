import { useTranslation } from "react-i18next";

export const useAdminCalendarPresentation = () => {
  const { t, i18n } = useTranslation("beznyAdmin", { keyPrefix: "chrome" });
  const locale = i18n.resolvedLanguage ?? i18n.language;
  return {
    dir: i18n.dir(locale),
    labels: {
      chooseYear: t("calendarChooseYear"),
      clear: t("calendarClear"),
      invalid: t("calendarInvalid"),
      next: t("calendarNext"),
      nextYears: t("calendarNextYears"),
      open: t("calendarOpen"),
      outOfRange: t("valueInvalid"),
      previous: t("calendarPrevious"),
      previousYears: t("calendarPreviousYears"),
      today: t("calendarToday"),
    },
    locale,
  };
};
