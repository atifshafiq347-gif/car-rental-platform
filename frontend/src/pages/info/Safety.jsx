import InfoPage from "../../components/common/InfoPage";
import { useI18n } from "../../context/I18nContext";

export default function Safety() {
  const { t } = useI18n();
  return (
    <InfoPage
      eyebrow={t("info.safety.eyebrow")}
      title={t("info.safety.title")}
      description={t("info.safety.description")}
      sections={[
        { title: t("info.safety.s1.title"), body: t("info.safety.s1.body") },
        { title: t("info.safety.s2.title"), body: t("info.safety.s2.body") },
        { title: t("info.safety.s3.title"), body: t("info.safety.s3.body") },
      ]}
      cta={{ label: t("info.safety.cta"), to: "/cars" }}
    />
  );
}
