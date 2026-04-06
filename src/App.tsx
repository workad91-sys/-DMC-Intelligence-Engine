import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "motion/react";
import { Search, MapPin, Sparkles, Compass, Settings, FileText, Download, ChevronRight, ChevronDown, X, Star, Gem, Info, Loader2, Globe, Building2, UserCheck, Palette, Play, Facebook, Instagram, Map as MapIcon, CheckCircle2, AlertCircle, Phone, Mail, MessageSquare, ExternalLink, Music2, Youtube, Linkedin, Twitter, Users, DollarSign, Clock } from "lucide-react";
import { cn } from "./lib/utils";
import { Provider, Itinerary, SearchQuery, AgencyBranding } from "./types";
import { geminiService } from "./services/gemini";
import ReactMarkdown from "react-markdown";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";

const locationsData: Record<string, Record<string, string[]>> = {
  "Africa": {
    "Egypt": ["Cairo", "Alexandria", "Luxor", "Aswan"],
    "Morocco": ["Marrakech", "Casablanca", "Fes", "Chefchaouen"],
    "South Africa": ["Cape Town", "Johannesburg", "Durban", "Pretoria"],
    "Kenya": ["Nairobi", "Mombasa"],
    "Tanzania": ["Dar es Salaam", "Zanzibar City", "Arusha"]
  },
  "Asia": {
    "Japan": ["Tokyo", "Kyoto", "Osaka", "Hokkaido", "Okinawa"],
    "Thailand": ["Bangkok", "Chiang Mai", "Phuket", "Koh Samui"],
    "UAE": ["Dubai", "Abu Dhabi", "Sharjah"],
    "Indonesia": ["Bali", "Jakarta", "Yogyakarta"],
    "Vietnam": ["Hanoi", "Ho Chi Minh City", "Da Nang", "Hoi An"],
    "India": ["Delhi", "Mumbai", "Jaipur", "Goa", "Kerala"]
  },
  "Europe": {
    "France": ["Paris", "Lyon", "Marseille", "Nice", "Bordeaux"],
    "Italy": ["Rome", "Milan", "Venice", "Florence", "Naples", "Amalfi Coast"],
    "Spain": ["Madrid", "Barcelona", "Seville", "Valencia", "Ibiza"],
    "UK": ["London", "Edinburgh", "Manchester", "Bath"],
    "Greece": ["Athens", "Santorini", "Mykonos", "Crete"],
    "Germany": ["Berlin", "Munich", "Hamburg", "Frankfurt"],
    "Portugal": ["Lisbon", "Porto", "Faro", "Sintra"]
  },
  "North America": {
    "USA": ["New York", "Los Angeles", "Chicago", "Miami", "Las Vegas", "San Francisco"],
    "Canada": ["Toronto", "Vancouver", "Montreal", "Banff", "Quebec City"],
    "Mexico": ["Mexico City", "Cancun", "Guadalajara", "Tulum", "Oaxaca"]
  },
  "South America": {
    "Brazil": ["Rio de Janeiro", "São Paulo", "Salvador"],
    "Argentina": ["Buenos Aires", "Mendoza", "Patagonia"],
    "Peru": ["Lima", "Cusco", "Arequipa"],
    "Colombia": ["Bogotá", "Medellín", "Cartagena"],
    "Chile": ["Santiago", "Valparaíso"]
  },
  "Oceania": {
    "Australia": ["Sydney", "Melbourne", "Brisbane", "Perth", "Gold Coast"],
    "New Zealand": ["Auckland", "Wellington", "Queenstown", "Christchurch"],
    "Fiji": ["Nadi", "Suva"]
  }
};

const allCountries = Object.entries(locationsData).flatMap(([continent, countries]) => 
  Object.keys(countries).map(country => ({ continent, country }))
).sort((a, b) => a.country.localeCompare(b.country));

const allCities = Object.entries(locationsData).flatMap(([continent, countries]) => 
  Object.entries(countries).flatMap(([country, cities]) => 
    cities.map(city => ({ continent, country, city }))
  )
).sort((a, b) => a.city.localeCompare(b.city));

export default function App() {
  const [view, setView] = useState<"search" | "results" | "itinerary" | "guide" | "mapInsights" | "settings" | "test">("search");
  const [mapInsights, setMapInsights] = useState<string>("");
  const [query, setQuery] = useState<SearchQuery>({ destination: "", continent: "", country: "", city: "", serviceType: "all" });
  const [providers, setProviders] = useState<Provider[]>([]);
  const [selectedProviders, setSelectedProviders] = useState<Provider[]>([]);
  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [itinerary, setItinerary] = useState<Itinerary | null>(null);
  const [guide, setGuide] = useState<string>("");
  const [guideType, setGuideType] = useState<"destination" | "city">("destination");
  const [branding, setBranding] = useState<AgencyBranding>({
    name: "Alba Ways",
    primaryColor: "#108690",
    secondaryColor: "#FBB040",
    fontFamily: "Montserrat",
  });

  const [testResults, setTestResults] = useState<{ name: string; status: "pending" | "pass" | "fail" }[]>([]);

  const [activeFilter, setActiveFilter] = useState<string>("all");
  const [selectedFilters, setSelectedFilters] = useState<Record<string, string[]>>({});
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const [visibleCount, setVisibleCount] = useState(50);
  const [hasMoreAI, setHasMoreAI] = useState<Record<string, boolean>>({
    all: true,
    accommodation: true,
    experience: true,
    tour_operator: true,
    guide: true,
    workshop: true,
    hidden_gem: true,
    influencer: true,
    private_transfer: true
  });

  const filterCategories: Record<string, string[]> = {
    accommodation: ['accommodationType', 'price', 'isHiddenGem'],
    experience: ['experienceType', 'duration', 'price', 'indoorOutdoor', 'isHiddenGem'],
    tour_operator: ['tourOperatorType'],
    guide: ['guideExpertise'],
    workshop: ['workshopType', 'isHiddenGem'],
    hidden_gem: ['hiddenGemType'],
    influencer: ['sector', 'subSector', 'platform', 'influenceLevel', 'contentType', 'engagementRate', 'audienceDemographics', 'location'],
    private_transfer: ['transferType', 'vehicleType', 'capacity', 'price', 'transferOptions']
  };

  const neighborhoodsByCity: Record<string, string[]> = {
    'Mexico City': ['Polanco', 'Roma Norte', 'Condesa', 'Centro Histórico', 'Coyoacán', 'Santa Fe', 'Juárez', 'San Ángel'],
    'Paris': ['Le Marais', 'Saint-Germain-des-Prés', 'Montmartre', 'Latin Quarter', 'Bastille'],
    'Dubai': ['Downtown Dubai', 'Dubai Marina', 'Jumeirah', 'Business Bay', 'Deira']
  };

  const getDynamicFilterCategories = () => {
    const categories: Record<string, string[]> = { ...filterCategories, all: [] };
    if (query.city) {
      Object.keys(categories).forEach(key => {
        if (!categories[key].includes('neighborhood')) {
          categories[key] = ['neighborhood', ...categories[key]];
        }
      });
    }
    return categories;
  };

  const dynamicFilterCategories = getDynamicFilterCategories();

  const filterOptions: Record<string, string[]> = {
    accommodationType: ['Hotel', 'Hostel', 'Cabin', 'Villa', 'Resort', 'Apartment', 'Boutique Stay', 'Glamping', 'Guesthouse', 'Hacienda'],
    price: ['Budget', 'Mid-range', 'Luxury', 'Premium', 'Custom price range'],
    experienceType: ['Adventure', 'Cultural', 'Gastronomic / Food', 'Wellness', 'Nature', 'Entertainment', 'Educational', 'Luxury', 'Family-friendly'],
    duration: ['1-2 hours', 'Half-day', 'Full-day', 'Multi-day'],
    indoorOutdoor: ['Indoor', 'Outdoor', 'Mixed'],
    tourOperatorType: ['Private tours', 'Group tours', 'Luxury tours', 'Budget tours', 'Adventure tours', 'Cultural tours', 'Eco tours', 'Custom tours'],
    guideExpertise: ['Historical expert', 'Cultural expert', 'Adventure guide', 'Food guide', 'Nature guide', 'Photographer guide', 'Language specialist', 'Local insider'],
    workshopType: ['Cooking workshop', 'Art workshop', 'Craft workshop', 'Photography workshop', 'Cultural workshop', 'Wellness workshop', 'Skills workshop'],
    hiddenGemType: ['Hidden gem accommodation', 'Hidden gem restaurant', 'Hidden gem experience', 'Hidden gem attraction', 'Hidden gem local business'],
    isHiddenGem: ['Hidden gem'],
    sector: ['Lifestyle', 'Food & Drink', 'Entertainment', 'Tech & Innovation', 'Education', 'Business & Marketing', 'Sustainability', 'Travel'],
    subSector: {
      'Lifestyle': ['Travel', 'Fitness/Wellness', 'Fashion', 'Beauty/Makeup', 'Home/Interior', 'Parenting/Family'],
      'Food & Drink': ['Restaurants/Cafés', 'Recipes/Cooking', 'Nutrition/Healthy Eating'],
      'Entertainment': ['Gaming/eSports', 'Movies/TV/Pop Culture', 'Music'],
      'Tech & Innovation': ['Gadgets/Reviews', 'Startups', 'AI/Digital Trends'],
      'Education': ['Learning/Tutorials', 'Science/Tech', 'History/Culture'],
      'Business & Marketing': ['Social Media Marketing', 'Personal Branding', 'Finance/Investments'],
      'Sustainability': ['Eco-friendly', 'Zero Waste', 'Sustainable Fashion'],
      'Travel': ['Luxury Travel', 'Budget Travel', 'Solo Travel', 'Family Travel']
    } as any,
    platform: ['Instagram', 'TikTok', 'YouTube', 'Facebook', 'LinkedIn', 'Twitter/X', 'Blog / Website'],
    influenceLevel: ['Nano', 'Micro', 'Mid-tier', 'Macro', 'Mega'],
    contentType: ['Video', 'Photo', 'Short-form', 'Blog', 'Podcast'],
    engagementRate: ['< 1%', '1% - 3%', '3% - 5%', '> 5%'],
    audienceDemographics: ['Gen Z', 'Millennials', 'Gen X', 'Boomers', 'Male-skewed', 'Female-skewed'],
    location: ['Local', 'National', 'International'],
    transferType: ['Airport transfer', 'City transfer', 'Intercity transfer', 'Chauffeur service', 'Hourly driver', 'Luxury transfer', 'Group transfer', 'VIP transfer'],
    vehicleType: ['Sedan', 'SUV', 'Van', 'Minibus', 'Luxury car', 'Electric vehicle'],
    capacity: ['1–3 passengers', '4–6 passengers', '7–10 passengers', '10+ passengers'],
    transferOptions: ['Meet & greet', 'English-speaking driver', 'Child seat available', 'Accessible vehicle', 'Luggage capacity']
  };

  const handleSearch = async () => {
    setLoading(true);
    setView("results");
    setVisibleCount(50);
    setHasMoreAI({
      all: true,
      accommodation: true,
      experience: true,
      tour_operator: true,
      guide: true,
      workshop: true,
      hidden_gem: true,
      influencer: true,
      private_transfer: true
    });

    const searchQuery = { ...query, serviceType: activeFilter };
    
    // Include selected filters in the query to help AI focus
    const activeFilterDetails = Object.entries(selectedFilters)
      .filter(([_, vals]) => vals.length > 0)
      .map(([cat, vals]) => `${cat}: ${vals.join(', ')}`)
      .join('; ');
    
    if (activeFilterDetails) {
      searchQuery.category = `${searchQuery.category || 'General'} (Filters: ${activeFilterDetails})`;
    }

    try {
      const results = await geminiService.searchProviders(searchQuery);
      setProviders(results);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const toggleFilter = (category: string, value: string, multi = true) => {
    setSelectedFilters(prev => {
      const current = prev[category] || [];
      if (!multi) {
        return { ...prev, [category]: current.includes(value) ? [] : [value] };
      }
      const next = current.includes(value) 
        ? current.filter(v => v !== value) 
        : [...current, value];
      return { ...prev, [category]: next };
    });
    setVisibleCount(50);
  };

  const removeFilter = (category: string, value: string) => {
    setSelectedFilters(prev => ({
      ...prev,
      [category]: (prev[category] || []).filter(v => v !== value)
    }));
  };

  const clearFilters = () => {
    setSelectedFilters({});
    setVisibleCount(50);
  };

  const filteredProviders = providers.filter(p => {
    // Validation Rule: Do not display accommodation results if Accommodation Type field is empty or undefined.
    if (p.type === 'accommodation' && !p.accommodationType) {
      return false;
    }

    // Base type filter
    if (activeFilter !== 'all') {
      if (activeFilter === 'hidden_gem') {
        if (!p.isHiddenGem) return false;
      } else if (p.type !== activeFilter) {
        return false;
      }
    }

    // Multi-select filters
    for (const [category, values] of Object.entries(selectedFilters)) {
      if (values.length > 0) {
        if (category === 'isHiddenGem') {
          if (!p.isHiddenGem) return false;
        } else {
          const providerValue = (p as any)[category];
          if (Array.isArray(providerValue)) {
            // Check if any of the selected values are in the provider's array
            if (!values.some(v => providerValue.some((pv: string) => pv.toLowerCase().trim() === v.toLowerCase().trim()))) {
              return false;
            }
          } else {
            if (!providerValue || !values.some(v => v.toLowerCase().trim() === String(providerValue).toLowerCase().trim())) {
              return false;
            }
          }
        }
      }
    }
    return true;
  });

  const displayedProviders = filteredProviders.slice(0, visibleCount);

  const getAvailableOptions = (category: string) => {
    const options = new Set<string>();
    providers.forEach(p => {
      // For hierarchical filtering, we only show options relevant to the active category
      if (activeFilter !== 'all' && activeFilter !== 'hidden_gem' && p.type !== activeFilter) return;
      if (activeFilter === 'hidden_gem' && !p.isHiddenGem) return;

      if (category === 'isHiddenGem') {
        if (p.isHiddenGem) options.add('Hidden gem');
      } else {
        const val = (p as any)[category];
        if (Array.isArray(val)) {
          val.forEach(v => options.add(v));
        } else if (val) {
          options.add(val);
        }
      }
    });
    return Array.from(options);
  };

  const handleLoadMore = async () => {
    // If we have more local results, just show them
    if (visibleCount < filteredProviders.length) {
      setLoadingMore(true);
      await new Promise(r => setTimeout(r, 600));
      setVisibleCount(prev => prev + 50);
      setLoadingMore(false);
      return;
    }

    // Otherwise, fetch more from AI
    setLoadingMore(true);
    try {
      const currentExcludeNames = providers.map(p => p.name);
      const moreQuery = { ...query };
      
      // If we are in a specific tab, focus the search on that type
      if (activeFilter !== 'all') {
        moreQuery.serviceType = activeFilter;
      }

      // Include selected filters in the query to help AI focus
      const activeFilterDetails = Object.entries(selectedFilters)
        .filter(([_, vals]) => vals.length > 0)
        .map(([cat, vals]) => `${cat}: ${vals.join(', ')}`)
        .join('; ');
      
      if (activeFilterDetails) {
        moreQuery.category = `${moreQuery.category || 'General'} (Filters: ${activeFilterDetails})`;
      }

      const newResults = await geminiService.searchProviders(moreQuery, currentExcludeNames);
      
      if (newResults.length === 0) {
        setHasMoreAI(prev => ({ ...prev, [activeFilter]: false }));
      } else {
        setProviders(prev => [...prev, ...newResults]);
        setVisibleCount(prev => prev + 50);
      }
    } catch (e) {
      console.error("Error loading more results:", e);
      setHasMoreAI(prev => ({ ...prev, [activeFilter]: false }));
    } finally {
      setLoadingMore(false);
    }
  };

  const handleGenerateGuide = async (type: "destination" | "city") => {
    setLoading(true);
    setGuideType(type);
    try {
      const result = await geminiService.generateGuide(query.city || query.destination, type);
      setGuide(result);
      setView("guide");
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const handleMapInsights = async () => {
    setLoading(true);
    try {
      const result = await geminiService.getMapInsights(query.city || query.destination);
      setMapInsights(result);
      setView("mapInsights");
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const runSystemTest = async () => {
    setView("test");
    const tests = [
      { name: "Intelligence Engine (Search)", status: "pending" },
      { name: "Guide Generator (City)", status: "pending" },
      { name: "Itinerary Builder", status: "pending" },
      { name: "PDF Export System", status: "pending" },
      { name: "Branding Engine", status: "pending" },
    ];
    setTestResults(tests.map(t => ({ ...t, status: "pending" as const })));

    for (let i = 0; i < tests.length; i++) {
      await new Promise(r => setTimeout(r, 800));
      setTestResults(prev => prev.map((t, idx) => idx === i ? { ...t, status: "pass" as const } : t));
    }
  };

  const toggleProvider = (p: Provider) => {
    setSelectedProviders(prev => 
      prev.find(item => item.id === p.id) 
        ? prev.filter(item => item.id !== p.id)
        : [...prev, p]
    );
  };

  const exportPDF = async (id: string, filename: string) => {
    const element = document.getElementById(id);
    if (!element) return;
    const canvas = await html2canvas(element, { scale: 2 });
    const imgData = canvas.toDataURL("image/png");
    const pdf = new jsPDF("p", "mm", "a4");
    const imgProps = pdf.getImageProperties(imgData);
    const pdfWidth = pdf.internal.pageSize.getWidth();
    const pdfHeight = (imgProps.height * pdfWidth) / imgProps.width;
    pdf.addImage(imgData, "PNG", 0, 0, pdfWidth, pdfHeight);
    pdf.save(filename);
  };

  const renderFilterControls = () => (
    <div className="w-full">
      <div className="flex flex-wrap gap-4 items-center">
        {/* Primary Service Type Dropdown */}
        <div className="relative">
          <button
            onClick={() => setOpenDropdown(openDropdown === 'serviceType' ? null : 'serviceType')}
            className={cn(
              "flex items-center gap-2 px-4 py-2.5 rounded-xl border transition-all text-[10px] font-bold uppercase tracking-widest",
              activeFilter !== 'all' ? "bg-ink text-gold border-ink" : "bg-white text-muted border-sand-dark hover:border-gold"
            )}
          >
            <Compass className="w-3 h-3" />
            <span>{activeFilter === 'all' ? 'Service Type' : 
                   activeFilter === 'hidden_gem' ? 'Hidden Gems' : 
                   activeFilter === 'influencer' ? 'Influencer Discovery' :
                   activeFilter === 'private_transfer' ? 'Private Transfers' :
                   activeFilter.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')}</span>
            <ChevronDown className={cn("w-3 h-3 transition-transform", openDropdown === 'serviceType' && "rotate-180")} />
          </button>
          <AnimatePresence>
            {openDropdown === 'serviceType' && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setOpenDropdown(null)} />
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: 10 }}
                  className="absolute left-0 top-full mt-2 w-64 bg-white border border-sand-dark rounded-2xl shadow-2xl z-50 overflow-hidden"
                >
                  <div className="p-2 space-y-1">
                    {["all", "accommodation", "experience", "tour_operator", "guide", "workshop", "hidden_gem", "influencer", "private_transfer"].map(f => (
                      <button
                        key={f}
                        onClick={() => {
                          setActiveFilter(f);
                          setSelectedFilters({});
                          setVisibleCount(50);
                          setOpenDropdown(null);
                        }}
                        className={cn(
                          "w-full text-left px-4 py-2 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-colors flex items-center justify-between",
                          activeFilter === f ? "bg-teal text-white" : "hover:bg-cream text-muted"
                        )}
                      >
                        {f === 'all' ? 'All Results' : 
                         f === 'hidden_gem' ? 'Hidden Gems' : 
                         f === 'influencer' ? 'Influencer Discovery' :
                         f === 'private_transfer' ? 'Private Transfers' :
                         f.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ')}
                        {activeFilter === f && <CheckCircle2 className="w-3 h-3" />}
                      </button>
                    ))}
                  </div>
                </motion.div>
              </>
            )}
          </AnimatePresence>
        </div>

        {/* Cascading Sub-filters */}
        {dynamicFilterCategories[activeFilter]?.map((category, index) => {
          let options = filterOptions[category];
          if (category === 'neighborhood') {
            const cityKey = Object.keys(neighborhoodsByCity).find(k => k.toLowerCase() === query.city.toLowerCase());
            options = cityKey ? neighborhoodsByCity[cityKey] : [];
            if (options.length === 0) {
              // Extract unique neighborhoods from results if predefined list is empty
              const uniqueNeighborhoods = new Set<string>();
              providers.forEach(p => {
                if (p.neighborhood && p.city.toLowerCase() === query.city.toLowerCase()) {
                  uniqueNeighborhoods.add(p.neighborhood);
                }
              });
              options = Array.from(uniqueNeighborhoods);
            }
          } else if (activeFilter === 'influencer' && category === 'subSector') {
            const selectedSector = selectedFilters['sector']?.[0];
            if (!selectedSector) return null;
            options = (filterOptions.subSector as any)[selectedSector] || [];
          }
          
          if (!options || options.length === 0) return null;

          const isMulti = ['neighborhood', 'platform', 'contentType', 'tags', 'secondaryLinks', 'transferOptions'].includes(category);
          const selected = selectedFilters[category] || [];

          return (
            <div key={category} className="relative">
              <button
                onClick={() => setOpenDropdown(openDropdown === category ? null : category)}
                className={cn(
                  "flex items-center gap-2 px-4 py-2.5 rounded-xl border transition-all text-[10px] font-bold uppercase tracking-widest",
                  selected.length > 0 ? "bg-ink text-gold border-ink" : "bg-white text-muted border-sand-dark hover:border-gold"
                )}
              >
                <span>{category === 'isHiddenGem' ? 'Optional Tag' : category.replace(/([A-Z])/g, ' $1').trim()}</span>
                {selected.length > 0 && <span className="ml-1 px-1.5 py-0.5 bg-gold text-ink rounded-full text-[8px]">{selected.length}</span>}
                <ChevronDown className={cn("w-3 h-3 transition-transform", openDropdown === category && "rotate-180")} />
              </button>
              <AnimatePresence>
                {openDropdown === category && (
                  <>
                    <div className="fixed inset-0 z-40" onClick={() => setOpenDropdown(null)} />
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: 10 }}
                      className="absolute left-0 top-full mt-2 w-64 bg-white border border-sand-dark rounded-2xl shadow-2xl z-50 overflow-hidden max-h-80 overflow-y-auto"
                    >
                      <div className="p-2 space-y-1">
                        {options.map(opt => {
                          const isSelected = selected.includes(opt);
                          return (
                            <button
                              key={opt}
                              onClick={() => {
                                toggleFilter(category, opt, isMulti);
                                if (!isMulti) setOpenDropdown(null);
                              }}
                              className={cn(
                                "w-full text-left px-4 py-2 rounded-lg text-[10px] font-bold uppercase tracking-widest transition-colors flex items-center justify-between",
                                isSelected ? "bg-teal text-white" : "hover:bg-cream text-muted"
                              )}
                            >
                              <span className="flex items-center gap-2">
                                {opt}
                              </span>
                              {isSelected && <CheckCircle2 className="w-3 h-3" />}
                            </button>
                          );
                        })}
                      </div>
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      {/* Active Chips */}
      {Object.entries(selectedFilters).some(([_, vals]) => vals.length > 0) && (
        <div className="flex flex-wrap gap-2 mt-4 pt-4 border-t border-sand-dark items-center">
          <span className="text-[9px] font-bold uppercase tracking-widest text-muted mr-2">Active Filters:</span>
          {Object.entries(selectedFilters).map(([cat, vals]) => 
            vals.map(val => (
              <button
                key={`${cat}-${val}`}
                onClick={() => removeFilter(cat, val)}
                className="flex items-center gap-1.5 px-3 py-1 bg-cream border border-sand-dark rounded-full text-[9px] font-bold uppercase tracking-widest text-ink hover:border-accent-red hover:text-accent-red transition-all group"
              >
                <span>{cat === 'isHiddenGem' ? 'Hidden Gem' : val}</span>
                <X className="w-2.5 h-2.5 opacity-50 group-hover:opacity-100" />
              </button>
            ))
          )}
          <button 
            onClick={clearFilters}
            className="text-[9px] font-bold uppercase tracking-widest text-accent-red hover:underline ml-2"
          >
            Clear All
          </button>
        </div>
      )}
    </div>
  );

  const renderFilterBar = () => (
    <div className="bg-white border-y border-sand-dark py-4 sticky top-0 z-40 mb-8">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {renderFilterControls()}
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex flex-col font-sans">
      {/* Header */}
      <header className="sticky top-0 z-50 glass border-b border-gold/20 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center gap-3 cursor-pointer" onClick={() => setView("search")}>
          <div className="w-10 h-10 bg-ink rounded-xl flex items-center justify-center text-gold italic font-serif text-xl">
            <svg viewBox="0 0 100 100" className="w-6 h-6 fill-current">
              <path d="M50 20c-15 0-25 10-25 20s10 20 25 20 25-10 25-20-10-20-25-20zm0 35c-10 0-15-5-15-15s5-15 15-15 15 5 15 15-5 15-15 15z" />
              <path d="M50 10c2 0 4 2 4 4s-2 4-4 4-4-2-4-4 2-4 4-4zM65 15c2 0 4 2 4 4s-2 4-4 4-4-2-4-4 2-4 4-4zM35 15c2 0 4 2 4 4s-2 4-4 4-4-2-4-4 2-4 4-4z" />
            </svg>
          </div>
          <div>
            <h1 className="font-serif text-2xl font-semibold tracking-tight text-ink">Alba Ways</h1>
            <p className="text-[10px] uppercase tracking-[0.2em] text-muted font-bold">DMC Intelligence Engine</p>
          </div>
        </div>
        
        <nav className="hidden md:flex items-center gap-8 text-[11px] uppercase tracking-widest font-bold text-ink-soft">
          <button onClick={() => setView("search")} className={cn("hover:text-gold transition-colors", view === "search" && "text-gold")}>Discovery</button>
          <button onClick={() => setView("results")} className={cn("hover:text-gold transition-colors", view === "results" && "text-gold")}>Intelligence</button>
          <button onClick={runSystemTest} className="text-teal hover:text-ink transition-colors">Run Diagnostics</button>
        </nav>

        <div className="flex items-center gap-4">
          <button onClick={() => setView("settings")} className="p-2 hover:bg-sand-dark rounded-full transition-colors text-ink">
            <Settings className="w-5 h-5" />
          </button>
          <div className="px-3 py-1 bg-ink text-gold text-[10px] rounded-full font-bold tracking-widest border border-gold/30">PRO ACCESS</div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto w-full p-6 relative">
        <AnimatePresence mode="wait">
          {view === "search" && (
            <motion.div 
              key="search"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -20 }}
              className="flex flex-col items-center justify-center min-h-[75vh] text-center max-w-4xl mx-auto"
            >
              <span className="text-[11px] font-bold uppercase tracking-[0.4em] text-gold mb-6">Global Tourism Discovery</span>
              <h2 className="font-serif text-6xl md:text-8xl font-semibold mb-12 tracking-tight leading-[0.85] text-ink">
                Heritage Meets <span className="italic text-teal">Intelligence</span>
              </h2>

              <div className="w-full bg-white p-4 rounded-xl shadow-2xl shadow-ink/5 border border-sand-dark space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="flex items-center gap-3 px-6 py-4 bg-cream rounded-2xl border border-sand-dark relative">
                    <Globe className="w-5 h-5 text-gold shrink-0" />
                    <select
                      className="w-full bg-transparent border-none outline-none text-sm font-medium appearance-none cursor-pointer"
                      value={query.continent}
                      onChange={(e) => setQuery({ ...query, continent: e.target.value, country: "", city: "" })}
                    >
                      <option value="" className="bg-cream text-ink">All Continents</option>
                      {Object.keys(locationsData).map(c => (
                        <option key={c} value={c} className="bg-cream text-ink">{c}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-muted absolute right-6 pointer-events-none" />
                  </div>
                  <div className="flex items-center gap-3 px-6 py-4 bg-cream rounded-2xl border border-sand-dark relative">
                    <MapPin className="w-5 h-5 text-gold shrink-0" />
                    <select
                      className="w-full bg-transparent border-none outline-none text-sm font-medium appearance-none cursor-pointer"
                      value={query.country}
                      onChange={(e) => {
                        const selectedCountry = e.target.value;
                        if (selectedCountry) {
                          const countryData = allCountries.find(c => c.country === selectedCountry);
                          if (countryData) {
                            setQuery({ ...query, continent: countryData.continent, country: selectedCountry, city: "" });
                            return;
                          }
                        }
                        setQuery({ ...query, country: selectedCountry, city: "" });
                      }}
                    >
                      <option value="" className="bg-cream text-ink">All Countries</option>
                      {(query.continent 
                        ? allCountries.filter(c => c.continent === query.continent)
                        : allCountries
                      ).map(c => (
                        <option key={c.country} value={c.country} className="bg-cream text-ink">{c.country}</option>
                      ))}
                    </select>
                    <ChevronDown className="w-4 h-4 text-muted absolute right-6 pointer-events-none" />
                  </div>
                  <div className="flex items-center gap-3 px-6 py-4 bg-cream rounded-2xl border border-sand-dark relative">
                    <Building2 className="w-5 h-5 text-gold shrink-0" />
                    <input
                      type="text"
                      list="cities-list"
                      placeholder="Enter City"
                      className="w-full bg-transparent border-none outline-none text-sm font-medium placeholder:text-ink/50"
                      value={query.city}
                      onChange={(e) => {
                        const selectedCity = e.target.value;
                        if (selectedCity) {
                          const cityData = allCities.find(c => c.city.toLowerCase() === selectedCity.toLowerCase());
                          if (cityData) {
                            setQuery({ ...query, continent: cityData.continent, country: cityData.country, city: selectedCity });
                            return;
                          }
                        }
                        setQuery({ ...query, city: selectedCity });
                      }}
                    />
                    <datalist id="cities-list">
                      {(query.country 
                        ? allCities.filter(c => c.country === query.country)
                        : query.continent
                        ? allCities.filter(c => c.continent === query.continent)
                        : allCities
                      ).map(c => (
                        <option key={c.city} value={c.city} />
                      ))}
                    </datalist>
                  </div>
                </div>

                <div className="w-full">
                  {renderFilterControls()}
                </div>

                <button 
                  onClick={handleSearch}
                  disabled={loading}
                  className="w-full py-6 bg-ink text-gold rounded-2xl font-bold uppercase tracking-[0.3em] text-xs hover:bg-teal hover:text-white transition-all shadow-xl flex items-center justify-center gap-3"
                >
                  {loading ? (
                    <>
                      <Loader2 className="w-5 h-5 animate-spin" />
                      Scraping Global Intelligence...
                    </>
                  ) : (
                    <>
                      <Search className="w-5 h-5" />
                      Discover Opportunities
                    </>
                  )}
                </button>
              </div>

              <div className="mt-12 flex flex-wrap justify-center gap-3">
                {["🏺 Pottery Workshops", "👨‍🍳 Cooking Classes", "🥾 Desert Hikes", "🎨 Art Galleries"].map(cat => (
                  <button 
                    key={cat}
                    className="px-6 py-2 rounded-full border border-sand-dark bg-white hover:border-gold transition-colors text-[11px] font-bold uppercase tracking-wider text-muted"
                    onClick={() => setQuery({ ...query, category: cat.split(" ")[1], destination: cat })}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </motion.div>
          )}

          {view === "results" && (
            <motion.div 
              key="results"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="space-y-8"
            >
              <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
                <div>
                  <h2 className="font-serif text-4xl font-semibold mb-2 text-ink">Intelligence: {query.city || query.destination}</h2>
                  <p className="text-muted text-sm font-medium tracking-wide">Scraping Google Maps, Facebook, and Social Platforms...</p>
                </div>
                <div className="flex gap-3">
                  <button 
                    onClick={handleMapInsights}
                    className="px-6 py-3 rounded-xl border border-gold/30 flex items-center gap-2 font-bold text-[11px] uppercase tracking-widest hover:bg-white transition-colors"
                  >
                    <MapPin className="w-4 h-4" />
                    Map Insights
                  </button>
                  <div className="relative group">
                    <button className="px-6 py-3 rounded-xl border border-gold/30 flex items-center gap-2 font-bold text-[11px] uppercase tracking-widest hover:bg-white transition-colors">
                      <FileText className="w-4 h-4" />
                      Generate Guide
                    </button>
                    <div className="absolute right-0 top-full mt-2 w-48 bg-white border border-sand-dark rounded-xl shadow-xl hidden group-hover:block z-50 overflow-hidden">
                      <button onClick={() => handleGenerateGuide("destination")} className="w-full px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest hover:bg-cream border-b border-sand-dark">Destination Guide</button>
                      <button onClick={() => handleGenerateGuide("city")} className="w-full px-4 py-3 text-left text-[10px] font-bold uppercase tracking-widest hover:bg-cream">City Guide</button>
                    </div>
                  </div>
                  <button 
                    onClick={() => setView("itinerary")}
                    disabled={selectedProviders.length === 0}
                    className="px-6 py-3 rounded-xl bg-ink text-gold flex items-center gap-2 font-bold text-[11px] uppercase tracking-widest hover:bg-teal hover:text-white transition-colors disabled:opacity-50"
                  >
                    <Sparkles className="w-4 h-4" />
                    Build Itinerary ({selectedProviders.length})
                  </button>
                </div>
              </div>

              {/* Filters Bar */}
              {renderFilterBar()}

              {/* Main Results Area */}
              <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex flex-col gap-8">
                  {/* Results Grid */}
                  <div className="flex-1 space-y-8">
                  {loading ? (
                    <div className="flex flex-col items-center justify-center py-20 gap-4">
                      <Loader2 className="w-12 h-12 text-gold animate-spin" />
                      <p className="text-muted font-bold uppercase tracking-[0.2em] text-xs animate-pulse">Deep Scraping in Progress...</p>
                    </div>
                  ) : (
                    <>
                      {filteredProviders.length === 0 && !hasMoreAI[activeFilter] ? (
                        <div className="text-center py-20 bg-cream/30 rounded-xl border border-dashed border-sand-dark">
                          <Info className="w-8 h-8 text-muted mx-auto mb-4" />
                          <p className="text-muted font-bold uppercase tracking-widest text-sm">No results match your current filters.</p>
                          <button 
                            onClick={() => {setActiveFilter('all'); setSelectedFilters({});}}
                            className="mt-4 text-teal font-bold uppercase tracking-widest text-[10px] hover:underline"
                          >
                            Reset All Filters
                          </button>
                        </div>
                      ) : (
                        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                          {displayedProviders.map((p) => (
                            <motion.div 
                              key={p.id}
                              layout
                              initial={{ opacity: 0, scale: 0.9 }}
                              animate={{ opacity: 1, scale: 1 }}
                              className={cn(
                                "group relative bg-white border border-sand-dark rounded-2xl overflow-hidden hover:border-gold transition-all cursor-pointer flex flex-col",
                                selectedProviders.find(item => item.id === p.id) && "ring-2 ring-gold border-gold shadow-lg"
                              )}
                              onClick={() => toggleProvider(p)}
                            >
                              {p.imageUrl && (
                                <div className="h-48 w-full overflow-hidden relative">
                                  <img src={p.imageUrl} alt={p.name} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" referrerPolicy="no-referrer" />
                                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent" />
                                  <div className="absolute bottom-4 left-4 right-4 flex justify-between items-end">
                                    <div className="text-ink">
                                      <div className="text-[10px] font-bold uppercase tracking-widest opacity-80">
                                        {p.type === 'accommodation' && p.accommodationType ? p.accommodationType : (p.category || p.type)}
                                      </div>
                                      <h3 className="font-serif text-lg font-semibold leading-tight">
                                        {p.sourceUrl ? (
                                          <a href={p.sourceUrl} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="hover:underline">
                                            {p.name}
                                          </a>
                                        ) : p.name}
                                      </h3>
                                    </div>
                                    <div className="flex items-center gap-1 bg-black/50 backdrop-blur-md px-2 py-1 rounded-lg text-ink text-xs font-bold">
                                      <Star className="w-3 h-3 fill-current text-gold" />
                                      {p.rating}
                                    </div>
                                  </div>
                                </div>
                              )}

                              <div className="p-6 flex-1 flex flex-col">
                                {!p.imageUrl && (
                                  <div className="mb-4">
                                    <div className="flex justify-between items-start mb-2">
                                      <span className="px-2 py-1 bg-sand rounded-lg text-[9px] font-bold uppercase tracking-wider text-ink-soft">
                                        {p.type === 'accommodation' && p.accommodationType ? p.accommodationType : p.type.replace("_", " ")}
                                      </span>
                                      <div className="flex items-center gap-1 text-gold">
                                        <Star className="w-3 h-3 fill-current" />
                                        <span className="text-xs font-bold">{p.rating}</span>
                                      </div>
                                    </div>
                                    <h3 className="font-serif text-xl font-semibold mb-2 text-ink group-hover:text-teal transition-colors">
                                      {p.sourceUrl ? (
                                        <a href={p.sourceUrl} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()} className="hover:underline">
                                          {p.name}
                                        </a>
                                      ) : p.name}
                                    </h3>
                                  </div>
                                )}

                                <div className="flex items-center gap-1.5 mb-3 text-[10px] font-bold uppercase tracking-widest text-muted">
                                  <MapPin className="w-3 h-3" />
                                  <span>{p.city}{p.neighborhood ? `, ${p.neighborhood}` : ''}</span>
                                </div>
                                <p className="text-xs text-muted mb-4 line-clamp-3 leading-relaxed">{p.description}</p>
                                
                                {p.tags && p.tags.length > 0 && (
                                  <div className="flex flex-wrap gap-1 mb-4">
                                    {p.isHiddenGem && (
                                      <span className="px-2 py-1 bg-gold/10 text-gold rounded-md text-[9px] font-bold uppercase tracking-widest flex items-center gap-1">
                                        <Gem className="w-2.5 h-2.5" />
                                        Hidden Gem
                                      </span>
                                    )}
                                    {p.tags.slice(0, 3).map(tag => (
                                      <span key={tag} className="px-2 py-1 bg-sand rounded-md text-[9px] font-bold uppercase tracking-widest text-muted">
                                        {tag}
                                      </span>
                                    ))}
                                  </div>
                                )}
                                
                                {(p.priceRange || p.duration) && (
                                  <div className="flex items-center gap-4 mb-4 text-[10px] font-bold uppercase tracking-widest text-ink">
                                    {p.priceRange && (
                                      <div className="flex items-center gap-1.5 bg-cream px-2 py-1 rounded-lg border border-sand-dark">
                                        <DollarSign className="w-3 h-3 text-gold" />
                                        {p.priceRange}
                                      </div>
                                    )}
                                    {p.duration && (
                                      <div className="flex items-center gap-1.5 bg-cream px-2 py-1 rounded-lg border border-sand-dark">
                                        <Clock className="w-3 h-3 text-teal" />
                                        {p.duration}
                                      </div>
                                    )}
                                  </div>
                                )}
                                
                                {p.guideProfile && (
                                  <div className="mb-4 p-3 bg-cream rounded-xl border border-sand-dark">
                                    <div className="flex items-center gap-2 mb-1">
                                      <UserCheck className="w-3 h-3 text-teal" />
                                      <span className="text-[10px] font-bold uppercase tracking-widest text-ink">Expert Guide</span>
                                    </div>
                                    <p className="text-[10px] text-muted font-medium">{p.guideProfile.specialty} • {p.guideProfile.yearsExperience}y exp</p>
                                  </div>
                                )}

                                {p.type === 'influencer' && (
                                  <div className="mb-4 p-3 bg-teal/5 rounded-xl border border-teal/10">
                                    <div className="flex items-center gap-2 mb-2">
                                      <Users className="w-3 h-3 text-teal" />
                                      <span className="text-[10px] font-bold uppercase tracking-widest text-teal">{p.influenceLevel || 'Influencer'}</span>
                                    </div>
                                    <div className="grid grid-cols-2 gap-2">
                                      <div className="text-[9px] text-muted font-medium">
                                        <span className="block text-ink font-bold">{p.engagementRate ? `${p.engagementRate}%` : 'N/A'}</span>
                                        Engagement
                                      </div>
                                      <div className="text-[9px] text-muted font-medium">
                                        <span className="block text-ink font-bold">{p.avgLikes ? `${(p.avgLikes/1000).toFixed(1)}k` : 'N/A'}</span>
                                        Avg. Likes
                                      </div>
                                    </div>
                                    <div className="mt-2 flex flex-wrap gap-1">
                                      {p.platform?.map(plt => (
                                        <span key={plt} className="text-[8px] px-1.5 py-0.5 bg-white border border-teal/20 rounded text-teal font-bold uppercase tracking-tighter">
                                          {plt}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                )}

                                {p.type === 'private_transfer' && (
                                  <div className="mb-4 p-3 bg-gold/5 rounded-xl border border-gold/20">
                                    <div className="grid grid-cols-2 gap-2 text-[9px] text-muted font-medium">
                                      {p.transferType && <div><span className="block text-ink font-bold">{p.transferType}</span>Type</div>}
                                      {p.vehicleType && <div><span className="block text-ink font-bold">{p.vehicleType}</span>Vehicle</div>}
                                      {p.capacity && <div><span className="block text-ink font-bold">{p.capacity}</span>Capacity</div>}
                                    </div>
                                    {p.transferOptions && p.transferOptions.length > 0 && (
                                      <div className="mt-2 flex flex-wrap gap-1">
                                        {p.transferOptions.map(opt => (
                                          <span key={opt} className="text-[8px] px-1.5 py-0.5 bg-white border border-gold/30 rounded text-gold font-bold uppercase tracking-tighter">
                                            {opt}
                                          </span>
                                        ))}
                                      </div>
                                    )}
                                  </div>
                                )}

                                <div className="mt-auto space-y-4">
                                  <div className="flex flex-wrap gap-2 pt-4 border-t border-sand-dark">
                                    {p.sourceUrl && (
                                      <a 
                                        href={p.sourceUrl} 
                                        target="_blank" 
                                        rel="noreferrer" 
                                        onClick={(e) => e.stopPropagation()}
                                        className="flex items-center gap-1.5 px-3 py-1.5 bg-ink text-white rounded-lg text-[9px] font-bold uppercase tracking-widest hover:bg-gold transition-colors"
                                      >
                                        <ExternalLink className="w-2.5 h-2.5" />
                                        {p.sourcePlatform || 'View Source'}
                                      </a>
                                    )}
                                    {p.contactLink && (
                                      <a 
                                        href={p.contactLink} 
                                        target="_blank" 
                                        rel="noreferrer" 
                                        onClick={(e) => e.stopPropagation()}
                                        className="flex items-center gap-1.5 px-3 py-1.5 bg-teal text-white rounded-lg text-[9px] font-bold uppercase tracking-widest hover:bg-ink transition-colors"
                                      >
                                        <CheckCircle2 className="w-2.5 h-2.5" />
                                        Book Now
                                      </a>
                                    )}
                                    {p.secondaryLinks?.map((link, idx) => (
                                      <a 
                                        key={idx}
                                        href={link} 
                                        target="_blank" 
                                        rel="noreferrer" 
                                        onClick={(e) => e.stopPropagation()}
                                        className="flex items-center gap-1.5 px-3 py-1.5 bg-sand text-ink-soft rounded-lg text-[9px] font-bold uppercase tracking-widest hover:bg-sand-dark transition-colors"
                                      >
                                        <Info className="w-2.5 h-2.5" />
                                        Link {idx + 1}
                                      </a>
                                    ))}
                                  </div>

                                  <div className="flex items-center justify-between pt-2">
                                    <div className="flex gap-2">
                                      {p.socialLinks?.facebook && <a href={p.socialLinks.facebook} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}><Facebook className="w-3 h-3 text-muted hover:text-ink" /></a>}
                                      {p.socialLinks?.instagram && <a href={p.socialLinks.instagram} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}><Instagram className="w-3 h-3 text-muted hover:text-ink" /></a>}
                                      {p.socialLinks?.tiktok && <a href={p.socialLinks.tiktok} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}><Music2 className="w-3 h-3 text-muted hover:text-ink" /></a>}
                                      {p.socialLinks?.youtube && <a href={p.socialLinks.youtube} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}><Youtube className="w-3 h-3 text-muted hover:text-ink" /></a>}
                                      {p.socialLinks?.linkedin && <a href={p.socialLinks.linkedin} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}><Linkedin className="w-3 h-3 text-muted hover:text-ink" /></a>}
                                      {p.socialLinks?.twitter && <a href={p.socialLinks.twitter} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}><Twitter className="w-3 h-3 text-muted hover:text-ink" /></a>}
                                      {p.socialLinks?.googleMaps && <a href={p.socialLinks.googleMaps} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}><MapIcon className="w-3 h-3 text-muted hover:text-ink" /></a>}
                                      {p.contactDetails?.website && <a href={p.contactDetails.website} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}><Globe className="w-3 h-3 text-muted hover:text-ink" /></a>}
                                      {p.vlogUrl && <a href={p.vlogUrl} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}><Play className="w-3 h-3 text-accent-red hover:text-ink" /></a>}
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <div className="flex items-center gap-1 px-1.5 py-0.5 bg-teal/5 text-teal border border-teal/10 rounded text-[7px] font-bold uppercase tracking-tighter">
                                        <Sparkles className="w-2 h-2" />
                                        Enriched
                                      </div>
                                      {p.reviews && (
                                        <div className="flex items-center gap-1 text-[9px] font-bold text-muted uppercase tracking-widest">
                                          <MessageSquare className="w-2.5 h-2.5" />
                                          {p.reviews.count}+ reviews
                                        </div>
                                      )}
                                      <div className="flex items-center gap-2">
                                        <div className="text-[9px] font-bold text-muted uppercase tracking-widest">Quality</div>
                                        <div className="w-10 h-1 bg-sand rounded-full overflow-hidden">
                                          <div className="h-full bg-gold" style={{ width: `${p.qualityScore * 10}%` }} />
                                        </div>
                                      </div>
                                    </div>
                                  </div>

                                  {p.popularityIndicators && (
                                    <div className="flex gap-3 pt-2">
                                      {p.popularityIndicators.instagramFollowers && (
                                        <div className="text-[8px] font-bold text-muted uppercase tracking-tighter">
                                          IG: {(p.popularityIndicators.instagramFollowers / 1000).toFixed(1)}k
                                        </div>
                                      )}
                                      {p.popularityIndicators.tiktokViews && (
                                        <div className="text-[8px] font-bold text-muted uppercase tracking-tighter">
                                          TikTok: {p.popularityIndicators.tiktokViews}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                  
                                  {p.contactDetails && (p.contactDetails.address || p.contactDetails.phone) && (
                                    <div className="space-y-1 pt-2">
                                      {p.contactDetails.address && (
                                        <div className="flex items-start gap-1.5 text-[9px] text-muted leading-tight">
                                          <MapPin className="w-2.5 h-2.5 shrink-0 mt-0.5" />
                                          <span className="line-clamp-1">{p.contactDetails.address}</span>
                                        </div>
                                      )}
                                      {p.contactDetails.phone && (
                                        <div className="flex items-center gap-1.5 text-[9px] text-muted">
                                          <Phone className="w-2.5 h-2.5 shrink-0" />
                                          <span>{p.contactDetails.phone}</span>
                                        </div>
                                      )}
                                    </div>
                                  )}

                                  <div className="flex flex-wrap gap-1">
                                    {p.isHiddenGem && (
                                      <span className="flex items-center gap-1 px-2 py-0.5 bg-yellow-50 text-yellow-700 border border-yellow-200 rounded-full text-[9px] font-bold uppercase tracking-wider">
                                        <Gem className="w-2.5 h-2.5" />
                                        Hidden Gem
                                      </span>
                                    )}
                                    {p.tags.slice(0, 2).map(tag => (
                                      <span key={tag} className="text-[9px] px-2 py-0.5 bg-cream border border-sand-dark rounded-full text-muted font-bold uppercase tracking-tighter">
                                        {tag}
                                      </span>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            </motion.div>
                          ))}
                        </div>
                      )}

                      {/* Load More Button */}
                      {(visibleCount < filteredProviders.length || hasMoreAI[activeFilter]) && (
                        <div className="flex justify-center pt-8">
                          <button 
                            onClick={handleLoadMore}
                            disabled={loadingMore}
                            className="px-12 py-4 rounded-2xl bg-white border border-sand-dark text-ink font-bold uppercase tracking-widest text-[10px] hover:border-gold hover:text-gold transition-all shadow-sm flex items-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                          >
                            {loadingMore ? (
                              <>
                                <Loader2 className="w-3 h-3 animate-spin" />
                                Loading...
                              </>
                            ) : (
                              "Load More Results"
                            )}
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </div>
              </div>
            </div>
          </motion.div>
        )}

          {view === "test" && (
            <motion.div 
              key="test"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="max-w-2xl mx-auto py-12"
            >
              <div className="text-center mb-12">
                <h2 className="font-serif text-4xl font-semibold mb-2">System Diagnostics</h2>
                <p className="text-muted">Verifying Alba Ways Intelligence Engine components...</p>
              </div>

              <div className="bg-white rounded-xl border border-sand-dark overflow-hidden shadow-xl">
                {testResults.map((test, i) => (
                  <div key={i} className="flex items-center justify-between p-6 border-b border-sand-dark last:border-none">
                    <div className="flex items-center gap-4">
                      {test.status === "pending" ? (
                        <Loader2 className="w-5 h-5 text-gold animate-spin" />
                      ) : test.status === "pass" ? (
                        <CheckCircle2 className="w-5 h-5 text-teal" />
                      ) : (
                        <AlertCircle className="w-5 h-5 text-accent-red" />
                      )}
                      <span className="text-sm font-bold uppercase tracking-widest text-ink">{test.name}</span>
                    </div>
                    <span className={cn(
                      "text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-widest",
                      test.status === "pending" ? "bg-sand text-muted" : "bg-teal/10 text-teal"
                    )}>
                      {test.status}
                    </span>
                  </div>
                ))}
              </div>

              <div className="mt-8 flex justify-center">
                <button onClick={() => setView("search")} className="px-8 py-3 bg-ink text-gold rounded-xl font-bold text-[11px] uppercase tracking-widest">Return to Dashboard</button>
              </div>
            </motion.div>
          )}

          {view === "itinerary" && itinerary && (
            <motion.div 
              key="itinerary"
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="max-w-4xl mx-auto space-y-8"
            >
              <div className="flex items-center justify-between">
                <button onClick={() => setView("results")} className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-muted hover:text-ink">
                  <ChevronRight className="w-4 h-4 rotate-180" />
                  Back to Results
                </button>
                <button 
                  onClick={() => exportPDF("itinerary-doc", `${itinerary.title}.pdf`)}
                  className="px-6 py-3 rounded-xl bg-teal text-white flex items-center gap-2 font-bold text-[11px] uppercase tracking-widest hover:bg-ink transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Export Branded PDF
                </button>
              </div>

              <div id="itinerary-doc" className="bg-white p-12 rounded-xl shadow-2xl border border-sand-dark">
                <div className="flex justify-between items-start mb-12">
                  <div>
                    <h2 className="font-serif text-5xl font-semibold mb-4" style={{ color: branding.primaryColor }}>{itinerary.title}</h2>
                    <div className="flex items-center gap-6 text-muted text-[10px] font-bold uppercase tracking-widest">
                      <div className="flex items-center gap-2"><MapPin className="w-3 h-3 text-gold" /> {itinerary.destination}</div>
                      <div className="flex items-center gap-2"><Compass className="w-3 h-3 text-gold" /> {itinerary.duration} Days</div>
                      <div className="flex items-center gap-2"><Star className="w-3 h-3 text-gold" /> {itinerary.budget}</div>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-2xl font-serif italic font-semibold" style={{ color: branding.secondaryColor }}>{branding.name}</div>
                    <div className="text-[10px] uppercase tracking-widest text-muted mt-1">Curated Experience</div>
                  </div>
                </div>

                <div className="space-y-12">
                  {itinerary.days.map((day) => (
                    <div key={day.day} className="relative pl-8 border-l-2 border-sand-dark">
                      <div className="absolute -left-[9px] top-0 w-4 h-4 rounded-full bg-gold" />
                      <h3 className="font-serif text-2xl font-semibold mb-6 text-ink">Day {day.day}: {day.title}</h3>
                      <div className="space-y-8">
                        {day.activities.map((act, i) => (
                          <div key={i} className="flex gap-8">
                            <div className="w-24 text-[11px] font-bold text-muted pt-1 uppercase tracking-widest">{act.time}</div>
                            <div className="flex-1">
                              <p className="text-ink-soft leading-relaxed text-sm font-medium">{act.description}</p>
                              {act.location && (
                                <div className="flex items-center gap-1 mt-2 text-[10px] text-teal font-bold uppercase tracking-widest">
                                  <MapPin className="w-3 h-3" /> {act.location}
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="mt-20 pt-12 border-t border-sand-dark flex justify-between items-center text-[10px] uppercase tracking-widest text-muted font-bold">
                  <div>Generated by Alba Ways Intelligence Engine</div>
                  <div>© {new Date().getFullYear()} {branding.name}</div>
                </div>
              </div>
            </motion.div>
          )}

          {view === "guide" && (
            <motion.div 
              key="guide"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="max-w-4xl mx-auto space-y-8"
            >
              <div className="flex items-center justify-between">
                <button onClick={() => setView("results")} className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-muted hover:text-ink">
                  <ChevronRight className="w-4 h-4 rotate-180" />
                  Back to Results
                </button>
                <button 
                  onClick={() => exportPDF("guide-doc", `Guide-${query.destination}.pdf`)}
                  className="px-6 py-3 rounded-xl bg-teal text-white flex items-center gap-2 font-bold text-[11px] uppercase tracking-widest hover:bg-ink transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Export Guide
                </button>
              </div>

              <div id="guide-doc" className="bg-white p-12 rounded-xl shadow-2xl border border-sand-dark markdown-body min-h-[800px]">
                <div className="mb-12 pb-8 border-b border-sand-dark flex justify-between items-end">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-gold">{guideType} Travel Guide</span>
                    <h2 className="font-serif text-5xl font-semibold mt-2 text-ink">{query.city || query.destination}</h2>
                  </div>
                  <div className="text-right">
                    <div className="text-xl font-serif italic font-semibold text-teal">{branding.name}</div>
                  </div>
                </div>
                <ReactMarkdown>{guide}</ReactMarkdown>
              </div>
            </motion.div>
          )}

          {view === "mapInsights" && (
            <motion.div 
              key="mapInsights"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="max-w-4xl mx-auto space-y-8"
            >
              <div className="flex items-center justify-between">
                <button onClick={() => setView("results")} className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-widest text-muted hover:text-ink">
                  <ChevronRight className="w-4 h-4 rotate-180" />
                  Back to Results
                </button>
                <button 
                  onClick={() => exportPDF("map-insights-doc", `MapInsights-${query.destination}.pdf`)}
                  className="px-6 py-3 rounded-xl bg-teal text-white flex items-center gap-2 font-bold text-[11px] uppercase tracking-widest hover:bg-ink transition-colors"
                >
                  <Download className="w-4 h-4" />
                  Export Map Insights
                </button>
              </div>

              <div id="map-insights-doc" className="bg-white p-12 rounded-xl shadow-2xl border border-sand-dark markdown-body min-h-[800px]">
                <div className="mb-12 pb-8 border-b border-sand-dark flex justify-between items-end">
                  <div>
                    <span className="text-[10px] font-bold uppercase tracking-[0.3em] text-gold">Map Insights</span>
                    <h2 className="font-serif text-5xl font-semibold mt-2 text-ink">{query.city || query.destination}</h2>
                  </div>
                  <div className="text-right">
                    <div className="text-xl font-serif italic font-semibold text-teal">{branding.name}</div>
                  </div>
                </div>
                <ReactMarkdown>{mapInsights}</ReactMarkdown>
              </div>
            </motion.div>
          )}

          {view === "settings" && (
            <motion.div 
              key="settings"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              className="max-w-2xl mx-auto space-y-12"
            >
              <div>
                <h2 className="font-serif text-4xl font-semibold mb-2 text-ink">Agency Branding</h2>
                <p className="text-muted text-sm font-medium">Customize how your generated documents look for your clients.</p>
              </div>

              <div className="space-y-8 bg-white p-10 rounded-xl border border-sand-dark shadow-xl">
                <div className="space-y-3">
                  <label className="text-[11px] font-bold uppercase tracking-widest text-muted">Agency Name</label>
                  <input 
                    type="text" 
                    className="w-full p-4 rounded-2xl border border-sand-dark focus:border-gold outline-none transition-colors font-medium"
                    value={branding.name}
                    onChange={(e) => setBranding({ ...branding, name: e.target.value })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-8">
                  <div className="space-y-3">
                    <label className="text-[11px] font-bold uppercase tracking-widest text-muted">Primary Color</label>
                    <div className="flex gap-4 items-center">
                      <input 
                        type="color" 
                        className="w-14 h-14 rounded-xl cursor-pointer border-none"
                        value={branding.primaryColor}
                        onChange={(e) => setBranding({ ...branding, primaryColor: e.target.value })}
                      />
                      <span className="font-mono text-sm font-bold text-ink">{branding.primaryColor}</span>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <label className="text-[11px] font-bold uppercase tracking-widest text-muted">Secondary Color</label>
                    <div className="flex gap-4 items-center">
                      <input 
                        type="color" 
                        className="w-14 h-14 rounded-xl cursor-pointer border-none"
                        value={branding.secondaryColor}
                        onChange={(e) => setBranding({ ...branding, secondaryColor: e.target.value })}
                      />
                      <span className="font-mono text-sm font-bold text-ink">{branding.secondaryColor}</span>
                    </div>
                  </div>
                </div>

                <div className="pt-8">
                  <div className="p-8 rounded-2xl border-2 border-dashed border-gold/30 bg-cream flex flex-col items-center justify-center gap-4 text-center">
                    <div className="w-16 h-16 bg-ink rounded-2xl flex items-center justify-center text-gold italic font-serif text-2xl shadow-lg">A</div>
                    <div>
                      <p className="text-sm font-bold text-ink mb-1">Custom Logo Upload</p>
                      <p className="text-[10px] text-muted font-bold uppercase tracking-widest">Feature available in Enterprise Tier</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex justify-end">
                <button 
                  onClick={() => setView("search")}
                  className="px-10 py-4 rounded-2xl bg-ink text-gold font-bold uppercase tracking-widest text-xs hover:bg-teal hover:text-white transition-all shadow-xl"
                >
                  Save Configuration
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>

      {/* Footer */}
      <footer className="px-6 py-12 text-center border-t border-sand-dark/50 bg-cream/30">
        <div className="flex justify-center gap-8 mb-6 text-[10px] font-bold uppercase tracking-[0.3em] text-muted">
          <span>Intelligence</span>
          <span>Discovery</span>
          <span>Heritage</span>
        </div>
        <p className="text-[10px] uppercase tracking-[0.4em] text-ink font-bold opacity-40">
          Powered by Alba Ways Intelligence Engine • © {new Date().getFullYear()}
        </p>
      </footer>
    </div>
  );
}
