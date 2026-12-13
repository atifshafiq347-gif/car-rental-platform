import InfoPage from "../../components/common/InfoPage";
import { useI18n } from "../../context/I18nContext";

export default function About() {
  const { t } = useI18n();
  return (
    <InfoPage
      eyebrow={t("info.about.eyebrow")}
      title={t("info.about.title")}
      description={t("info.about.description")}
      sections={[
        { title: t("info.about.s1.title"), body: t("info.about.s1.body") },
        { title: t("info.about.s2.title"), body: t("info.about.s2.body") },
        { title: t("info.about.s3.title"), body: t("info.about.s3.body") },
      ]}
      cta={{ label: t("info.about.cta"), to: "/cars" }}
    />
  );
}
