import InfoPage from "../../components/common/InfoPage";
import { useI18n } from "../../context/I18nContext";

export default function Terms() {
  const { t } = useI18n();
  return (
    <InfoPage
      eyebrow={t("info.terms.eyebrow")}
      title={t("info.terms.title")}
      description={t("info.terms.description")}
      sections={[
        { title: t("info.terms.s1.title"), body: t("info.terms.s1.body") },
        { title: t("info.terms.s2.title"), body: t("info.terms.s2.body") },
        { title: t("info.terms.s3.title"), body: t("info.terms.s3.body") },
      ]}
    />
  );
}
