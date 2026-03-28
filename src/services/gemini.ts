import { GoogleGenAI, Type } from "@google/genai";
import { Provider, Itinerary, SearchQuery, AgencyBranding } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

export const geminiService = {
  async searchProviders(query: SearchQuery, excludeNames: string[] = []): Promise<Provider[]> {
    const prompt = `Act as a high-end DMC intelligence engine. Search and index EXACTLY 50+ tourism providers in ${query.city || query.destination}, ${query.country || ""}, ${query.continent || ""}.
    
    CRITICAL DATA ACCURACY AND VALIDATION RULES:
    1. NO HALLUCINATIONS: Every result MUST be a real, existing business or provider. Do not invent names or places.
    2. LOCATION ACCURACY: Results MUST accurately match the selected location (${query.city || query.destination}).
    3. CATEGORY MATCH: Results MUST strictly belong to the selected service type (${query.serviceType}).
    4. ACTIVE BUSINESSES ONLY: EXCLUDE any listings marked as permanently closed, temporarily closed, not operating, or moved location. Prioritize active, recently updated, and verified sources.
    5. VALID WORKING LINKS: Each result MUST include real, working, and specific links (Google Maps, official website, booking link, Instagram, TikTok, Facebook). Links must correspond to the EXACT business. Avoid generic homepage links when a specific listing link is available. NO placeholder links (e.g., "https://example.com").
    
    CRITICAL: You MUST provide at least 50 results if they exist. Be exhaustive.

    Data Sources (MANDATORY):
    - Google Maps: Extract precise ratings, review counts, and location.
    - Google Search: Organic results and web presence.
    - Facebook: Sentiment, community events, and check-ins.
    - Instagram: Visuals, follower counts, and popularity.
    - TikTok: Travel vlogs, views, and trends.
    - Other relevant travel platforms (TripAdvisor, Yelp, etc.).

    Target Service Types: ${query.serviceType === 'hidden_gem' ? "Hidden Gems, Secret Spots, Local Favorites" : (query.serviceType === 'influencer' ? "Social Media Influencers, Content Creators, Travel Bloggers" : (query.serviceType === 'private_transfer' ? "Private Transfers, Airport Transfers, Chauffeur Services, Luxury Transfers" : (query.serviceType || "Hotels, Hostels, Boutique Stays, Villas, Local Operators, Tour Guides, Experiences, Workshops")))}.
    Category Focus: ${query.category || "General"}.
    ${query.serviceType === 'hidden_gem' ? "CRITICAL: Every provider MUST have isHiddenGem: true." : ""}
    ${query.serviceType === 'influencer' ? "CRITICAL: Every result MUST be an influencer or content creator." : ""}
    ${query.serviceType === 'private_transfer' ? "CRITICAL: Every result MUST be a private transfer service." : ""}
    ${excludeNames.length > 0 ? `EXCLUDE these providers already found: ${excludeNames.join(", ")}.` : ""}

    Skills:
    1. Scrape Google Maps: Extract precise ratings, review counts, and location.
    2. Scrape Facebook: Analyze local community sentiment and events.
    3. Media Discovery: Find representative image URLs and travel vlog links (YouTube/TikTok).
    4. Hidden Gem Detection: Identify high-sentiment, low-visibility spots.
    5. Guide Profiling: For tour guides, fetch languages, experience, and specialty.
    6. Popularity Analysis: Estimate followers/views from social platforms (Instagram, TikTok, Facebook, YouTube).
    7. Contact Discovery: Find phone numbers, emails, and physical addresses.
    8. Influencer Discovery: Find influencers based on sector, platform, audience size, content type, location, and engagement metrics.
    9. Neighborhood Mapping: Identify the specific neighborhood for each provider in the city.

    For each provider, provide: name, type, category, description, location, city, neighborhood, country, continent, rating, priceRange, tags, imageUrl, vlogUrl, socialLinks (facebook, googleMaps, instagram, tiktok, youtube, linkedin, twitter), qualityScore (1-10), sentimentScore (1-10), isHiddenGem (boolean), reviews (count and highlights), contactDetails (phone, email, website, address), popularityIndicators (instagramFollowers, tiktokViews, facebookCheckins, youtubeSubscribers, engagementRate), guideProfile (if applicable), sourcePlatform (e.g. "Google Maps", "Instagram", "TikTok"), sourceUrl (direct link to listing/profile), secondaryLinks (array of other direct links like booking, social posts), contactLink (direct reservation/booking/contact page), and for influencers: sector, subSector, platform (array), influenceLevel, contentType (array), engagementRate, avgLikes, avgComments, postFrequency, audienceDemographics, and for private transfers: transferType, vehicleType, capacity, transferOptions.
    
    Format the output as a JSON array of providers.`;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        toolConfig: { includeServerSideToolInvocations: true },
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              type: { type: Type.STRING, enum: ["accommodation", "transport", "tour_operator", "guide", "experience", "hidden_gem", "workshop", "influencer", "private_transfer"] },
              category: { type: Type.STRING },
              description: { type: Type.STRING },
              location: { type: Type.STRING },
              city: { type: Type.STRING },
              neighborhood: { type: Type.STRING },
              country: { type: Type.STRING },
              continent: { type: Type.STRING },
              rating: { type: Type.NUMBER },
              priceRange: { type: Type.STRING, description: "The actual price or price range, e.g., '$150/night'" },
              price: { type: Type.STRING, enum: ['Budget', 'Mid-range', 'Luxury', 'Premium', 'Custom price range'], description: "The price category" },
              duration: { type: Type.STRING },
              tags: { type: Type.ARRAY, items: { type: Type.STRING } },
              imageUrl: { type: Type.STRING },
              vlogUrl: { type: Type.STRING },
              socialLinks: {
                type: Type.OBJECT,
                properties: {
                  facebook: { type: Type.STRING },
                  googleMaps: { type: Type.STRING },
                  instagram: { type: Type.STRING },
                  tiktok: { type: Type.STRING },
                  youtube: { type: Type.STRING },
                  linkedin: { type: Type.STRING },
                  twitter: { type: Type.STRING },
                }
              },
              isHiddenGem: { type: Type.BOOLEAN },
              qualityScore: { type: Type.NUMBER },
              sentimentScore: { type: Type.NUMBER },
              sourcePlatform: { type: Type.STRING },
              sourceUrl: { type: Type.STRING },
              secondaryLinks: { type: Type.ARRAY, items: { type: Type.STRING } },
              contactLink: { type: Type.STRING },
              reviews: {
                type: Type.OBJECT,
                properties: {
                  count: { type: Type.NUMBER },
                  highlights: { type: Type.ARRAY, items: { type: Type.STRING } },
                }
              },
              contactDetails: {
                type: Type.OBJECT,
                properties: {
                  phone: { type: Type.STRING },
                  email: { type: Type.STRING },
                  website: { type: Type.STRING },
                  address: { type: Type.STRING },
                }
              },
              popularityIndicators: {
                type: Type.OBJECT,
                properties: {
                  instagramFollowers: { type: Type.NUMBER },
                  tiktokViews: { type: Type.STRING },
                  facebookCheckins: { type: Type.NUMBER },
                  youtubeSubscribers: { type: Type.NUMBER },
                  engagementRate: { type: Type.NUMBER },
                }
              },
              guideProfile: {
                type: Type.OBJECT,
                properties: {
                  languages: { type: Type.ARRAY, items: { type: Type.STRING } },
                  yearsExperience: { type: Type.NUMBER },
                  specialty: { type: Type.STRING },
                  bio: { type: Type.STRING },
                }
              },
              groupType: { type: Type.STRING, enum: ['Individual', 'Couples', 'Family', 'Friends', 'Corporate / Groups'] },
              accommodationType: { type: Type.STRING, enum: ['Hotel', 'Hostel', 'Resort', 'Cabin', 'Apartment', 'Villa', 'Boutique stay', 'Glamping', 'Guesthouse'] },
              experienceType: { type: Type.STRING, enum: ['Adventure', 'Cultural', 'Gastronomic / Food', 'Wellness', 'Nature', 'Entertainment', 'Educational', 'Luxury', 'Family-friendly'] },
              tourOperatorType: { type: Type.STRING, enum: ['Private tours', 'Group tours', 'Luxury tours', 'Budget tours', 'Adventure tours', 'Cultural tours', 'Eco tours', 'Custom tours'] },
              guideExpertise: { type: Type.STRING, enum: ['Historical expert', 'Cultural expert', 'Adventure guide', 'Food guide', 'Nature guide', 'Photographer guide', 'Language specialist', 'Local insider'] },
              workshopType: { type: Type.STRING, enum: ['Cooking', 'Art', 'Craft', 'Photography', 'Cultural', 'Wellness', 'Skills-based'] },
              hiddenGemType: { type: Type.STRING, enum: ['Accommodation', 'Restaurant', 'Experience', 'Attraction', 'Local business'] },
              // Influencer Fields
              sector: { type: Type.STRING },
              subSector: { type: Type.STRING },
              platform: { type: Type.ARRAY, items: { type: Type.STRING } },
              influenceLevel: { type: Type.STRING },
              contentType: { type: Type.ARRAY, items: { type: Type.STRING } },
              engagementRate: { type: Type.NUMBER },
              avgLikes: { type: Type.NUMBER },
              avgComments: { type: Type.NUMBER },
              postFrequency: { type: Type.STRING },
              audienceDemographics: { type: Type.STRING },
              transferType: { type: Type.STRING },
              vehicleType: { type: Type.STRING },
              capacity: { type: Type.STRING },
              transferOptions: { type: Type.ARRAY, items: { type: Type.STRING } }
            },
            required: ["name", "type", "description", "location", "city", "country", "continent", "rating", "priceRange", "tags", "isHiddenGem", "qualityScore", "sentimentScore"],
          },
        },
      },
    });

    try {
      const data = JSON.parse(response.text || "[]");
      return data.map((p: any, i: number) => ({
        ...p,
        id: `p-${i}-${Date.now()}`,
      }));
    } catch (e) {
      console.error("Failed to parse search results", e);
      return [];
    }
  },

  async generateItinerary(query: SearchQuery, selectedProviders: Provider[], branding?: AgencyBranding): Promise<Itinerary> {
    const prompt = `Create a professional, branded ${query.duration || 5}-day itinerary for ${query.destination}.
    Include high-quality descriptions, logistics timing (travel times between spots), and representative image descriptions for each activity.
    Use these providers: ${selectedProviders.map(p => p.name).join(", ")}.
    Format as JSON matching the Itinerary interface.`;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            destination: { type: Type.STRING },
            duration: { type: Type.NUMBER },
            budget: { type: Type.STRING },
            days: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  day: { type: Type.NUMBER },
                  title: { type: Type.STRING },
                  activities: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        time: { type: Type.STRING },
                        description: { type: Type.STRING },
                        location: { type: Type.STRING },
                        imageUrl: { type: Type.STRING },
                      },
                    },
                  },
                },
              },
            },
          },
        },
      },
    });

    try {
      const data = JSON.parse(response.text || "{}");
      return { ...data, id: `it-${Date.now()}`, branding };
    } catch (e) {
      throw new Error("Failed to generate itinerary");
    }
  },

  async generateGuide(destination: string, type: "destination" | "city"): Promise<string> {
    const sections = type === "destination" 
      ? `Overview (geography, culture, history, people), Best time to visit, Entry requirements (visas, etc.), Getting there, Getting around, Currency/Budget, Language, Safety/Health, Cities/Regions list, Landmarks, Natural wonders, Cultural experiences/festivals, Food/Cuisine, Accommodation types, Itinerary suggestions, Responsible travel, Emergency contacts.`
      : `City overview/history, Neighborhoods breakdown, Top attractions, Museums/Galleries, Parks/Waterfronts, Restaurants/Cafes, Bars/Nightlife, Shopping/Markets, Local transport, Where to stay (by neighborhood), Day trips, Hidden gems, Local etiquette, Accessibility, Practical info, Maps/Orientation, Events.`;

    const prompt = `Create an INSPIRATIONAL, high-end ${type} travel guide for ${destination}.
    Include these sections: ${sections}.
    For each major highlight or food experience, include a placeholder for a photo [PHOTO: description] and a relevant vlog link if possible.
    Use professional, engaging language suitable for a top-tier DMC.
    Format as Markdown.`;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        tools: [{ googleSearch: {} }],
        toolConfig: { includeServerSideToolInvocations: true },
      },
    });
    return response.text || "";
  },

  async getMapInsights(location: string): Promise<string> {
    const prompt = `Provide detailed map insights for ${location}. Include top-rated restaurants, nearby attractions, and local transportation options.`;

    const response = await ai.models.generateContent({
      model: "gemini-3-flash-preview",
      contents: prompt,
      config: {
        tools: [{ googleMaps: {} }],
      },
    });
    return response.text || "";
  },
};
