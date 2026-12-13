import InfoPage from "../../components/common/InfoPage";
import { useI18n } from "../../context/I18nContext";

export default function Privacy() {
  const { t } = useI18n();
  return (
    <InfoPage
      eyebrow={t("info.privacy.eyebrow")}
      title={t("info.privacy.title")}
      description={t("info.privacy.description")}
      sections={[
        { title: t("info.privacy.s1.title"), body: t("info.privacy.s1.body") },
        { title: t("info.privacy.s2.title"), body: t("info.privacy.s2.body") },
        { title: t("info.privacy.s3.title"), body: t("info.privacy.s3.body") },
      ]}
    />
  );
}
