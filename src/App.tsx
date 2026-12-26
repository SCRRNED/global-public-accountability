import { HashRouter, Link, Route, Routes } from "react-router-dom";
import { I18nProvider, useI18n } from "@/i18n";
import { ThemeProvider } from "@/theme";
import { RepoProvider } from "@/data/RepoContext";
import { Layout } from "@/components/Layout";
import { HomeScreen } from "@/screens/Home";
import { CountriesScreen } from "@/screens/Countries";
import { CountryDetailScreen } from "@/screens/CountryDetail";
import { PersonScreen } from "@/screens/PersonPage";
import { DecisionScreen } from "@/screens/DecisionPage";
import { DecisionsScreen } from "@/screens/DecisionsList";
import { SearchScreen } from "@/screens/SearchPage";
import { RankingScreen } from "@/screens/Ranking";
import { ComplaintsScreen } from "@/screens/ComplaintsScreen";
import { PromisesScreen } from "@/screens/PromisesScreen";
import { AssistantScreen } from "@/screens/AssistantScreen";
import { SourcesScreen } from "@/screens/SourcesPage";
import { AboutScreen, AccountabilityScreen } from "@/screens/InfoScreens";
import { ActorsScreen } from "@/screens/Actors";
import { BudgetsScreen } from "@/screens/Budgets";
import { InstitutionScreen, InstitutionsScreen } from "@/screens/Institutions";
import { CompareScreen } from "@/screens/Compare";

// HashRouter: works on any free static host (no server rewrites) and inside
// the Android WebView assets — deep links never 404.
function NotFound() {
  const { t } = useI18n();
  return (
    <div className="state-box">
      <h1>{t("notFound.title")}</h1>
      <p className="muted">{t("notFound.text")}</p>
      <Link to="/" className="btn btn-primary btn-sm">← {t("nav.home")}</Link>
    </div>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <I18nProvider>
        <RepoProvider>
          <HashRouter>
            <Layout>
              <Routes>
                <Route path="/" element={<HomeScreen />} />
                <Route path="/countries" element={<CountriesScreen />} />
                <Route path="/actors" element={<ActorsScreen />} />
                <Route path="/budgets" element={<BudgetsScreen />} />
                <Route path="/institutions" element={<InstitutionsScreen />} />
                <Route path="/institution/:key" element={<InstitutionScreen />} />
                <Route path="/compare" element={<CompareScreen />} />
                <Route path="/country/:id" element={<CountryDetailScreen />} />
                <Route path="/country/:id/:year" element={<CountryDetailScreen />} />
                <Route path="/person/:id" element={<PersonScreen />} />
                <Route path="/decisions" element={<DecisionsScreen />} />
                <Route path="/ranking" element={<RankingScreen />} />
                <Route path="/complaints" element={<ComplaintsScreen />} />
                <Route path="/promises" element={<PromisesScreen />} />
                <Route path="/assistant" element={<AssistantScreen />} />
                <Route path="/decision/:id" element={<DecisionScreen />} />
                <Route path="/search" element={<SearchScreen />} />
                <Route path="/sources" element={<SourcesScreen />} />
                <Route path="/accountability" element={<AccountabilityScreen />} />
                <Route path="/about" element={<AboutScreen />} />
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Layout>
          </HashRouter>
        </RepoProvider>
      </I18nProvider>
    </ThemeProvider>
  );
}
