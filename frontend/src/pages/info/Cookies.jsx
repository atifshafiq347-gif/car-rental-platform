import InfoPage from "../../components/common/InfoPage";
import { useI18n } from "../../context/I18nContext";

export default function Cookies() {
  const { t } = useI18n();
  return (
    <InfoPage
      eyebrow={t("info.cookies.eyebrow")}
      title={t("info.cookies.title")}
      description={t("info.cookies.description")}
      sections={[
        { title: t("info.cookies.s1.title"), body: t("info.cookies.s1.body") },
        { title: t("info.cookies.s2.title"), body: t("info.cookies.s2.body") },
      ]}
    />
  );
}
