import type { Service, ServiceCategory, ServiceProblem } from "@/types/content";

const visitFaq = {
  question: "What happens after I book?",
  answer: "The team can review the information you provide, confirm whether the request is within the service area, and discuss an appropriate next step. Scheduling is confirmed separately.",
} as const;

const service = (value: Service) => value;

const acRepair = service({
  id: "ac-repair", name: "AC Repair", slug: "ac-repair", href: "/services/cooling/ac-repair", shortDescription: "Cooling-system inspection and repair options.",
  summary: "When your home is not cooling as expected, a professional inspection can help clarify what the system needs.",
  description: "AC repair service focuses on understanding performance concerns, inspecting relevant components, and discussing appropriate options before approved work begins.",
  signs: ["The system runs but the home stays warm", "Airflow feels weaker or less consistent", "The system makes a new or unusual sound"],
  overview: ["When requesting AC repair, describe whether the system will not start, runs without cooling, or cools some rooms less effectively than others. Note when the change began and whether it is constant or comes and goes. Those details help the service professional understand the request; they do not establish a diagnosis.", "Share the equipment brand and model if you already have them, along with previous repairs and your ZIP code. Before authorizing work, ask the service professional to explain the findings, proposed repair, any parts needed and the applicable price. Repair and replacement are separate decisions, and neither is assumed from a symptom alone."],
  relatedServiceIds: ["ac-maintenance", "ac-replacement"], problems: [], faqs: [visitFaq, { question: "Does unusual noise always mean a major repair?", answer: "Not necessarily. Different conditions can create similar sounds, so an inspection may be appropriate before drawing a conclusion." }],
  brandGroupIds: ["hvac"], mediaId: "realAcCleaning", seo: { title: "AC Repair Services", description: "Explore AC repair service from Apex Home Services, including common cooling concerns, what to expect, related services, and how to request an inspection." }, status: "published",
});

const acInstallation = service({
  id: "ac-installation", name: "AC Installation", slug: "ac-installation", href: "/services/cooling/ac-installation", shortDescription: "Thoughtful planning for new cooling equipment.",
  summary: "A new cooling system should be considered in the context of the home, comfort goals, and existing equipment.",
  description: "Installation planning may include reviewing the current system, discussing household priorities, and considering equipment options appropriate to the property.",
  signs: ["You are planning a new or renovated space", "The existing system no longer meets household needs", "You want to compare current equipment options"],
  overview: ["For a new installation, describe the rooms or space you want to cool, whether the property already has cooling equipment, and any renovation plans. This gives the initial conversation a clearer starting point than choosing equipment from a model name alone.", "If the request is to replace an existing unit, the AC replacement page explains that starting point. For either route, ask what the proposed work includes, what property information or inspection is needed, and how equipment, timing and price will be confirmed before you approve the work."],
  relatedServiceIds: ["ac-replacement", "heat-pumps"], problems: [], faqs: [visitFaq, { question: "Can installation options be compared before work begins?", answer: "Yes. The purpose of the initial discussion is to understand the home and review available options before any work is approved." }],
  brandGroupIds: ["hvac"], mediaId: "realAcCleaning", seo: { title: "AC Installation Services", description: "Learn how Apex Home Services approaches residential AC installation planning, equipment discussions, and next-step service requests." }, status: "published",
});

const acMaintenance = service({
  id: "ac-maintenance", name: "AC Maintenance", slug: "ac-maintenance", href: "/services/cooling/ac-maintenance", shortDescription: "Seasonal attention for residential cooling systems.",
  summary: "Preventive cooling service provides an opportunity to review system condition before or during periods of regular use.",
  description: "A maintenance visit can focus on observable system condition and performance while creating space to discuss findings and possible next steps.",
  signs: ["A seasonal review is due", "Cooling performance has changed since last season", "You want the system inspected before regular use"],
  overview: ["Use a maintenance request to describe seasonal care needs, the equipment you have and when it was last serviced, if known. If the system has already stopped cooling or developed a specific fault, mention that clearly so the request is not mistaken for routine care.", "Outdoor AC unit cleaning appears in the existing maintenance offer. Ask the team to confirm whether your request is for outdoor-unit cleaning or a different maintenance scope; the terms should be clear before work is agreed. Maintenance does not guarantee future operation or include every possible repair."],
  relatedServiceIds: ["ac-repair", "heating-maintenance", "ac-replacement"], problems: [], faqs: [visitFaq, { question: "Does maintenance guarantee the system will not need repair?", answer: "No. Maintenance can support system awareness and care, but it cannot guarantee future operation or eliminate every possible issue." }],
  brandGroupIds: ["hvac"], mediaId: "realAcCleaning", seo: { title: "AC Maintenance Services", description: "Review residential AC maintenance from Apex Home Services, including common reasons to schedule seasonal system attention." }, status: "published",
});

const acReplacement = service({
  id: "ac-replacement", name: "AC Replacement", slug: "ac-replacement", href: "/services/cooling/ac-replacement", shortDescription: "Clear guidance when replacement is being considered.",
  summary: "When repair and replacement both deserve consideration, a system review can help organize the decision.",
  description: "Replacement discussions can consider current performance, the home, and available equipment options without assuming that replacement is always the answer.",
  signs: ["The system needs increasingly frequent attention", "Comfort needs have changed", "You want to compare repair and replacement paths"],
  overview: ["Replacement starts with equipment that is already in place. Share its brand and model, approximate age if known, recent repair history and the comfort problem you want to address. An older unit or a single symptom does not by itself establish that replacement is necessary.", "Ask for the repair and replacement options to be explained separately, including what equipment and work each proposal covers. Confirm any exclusions, pricing and scheduling before proceeding. A request for a comparison is not an agreement to replace the system."],
  relatedServiceIds: ["ac-repair", "ac-installation", "heat-pumps"], problems: [], faqs: [visitFaq, { question: "Does an older system automatically need replacement?", answer: "No. Age can be one consideration, but an inspection and a discussion of the system's condition are more useful than age alone." }],
  brandGroupIds: ["hvac"], mediaId: "realAcCleaning", seo: { title: "AC Replacement Services", description: "Consider residential AC replacement with a clear review of system concerns, household goals, and available next steps." }, status: "published",
});

const furnaceRepair = service({
  id: "furnace-repair", name: "Furnace Repair", slug: "furnace-repair", href: "/services/heating/furnace-repair", shortDescription: "Professional review of residential heating concerns.",
  summary: "If a furnace is not heating as expected, an inspection can help identify the relevant condition and available options.",
  description: "Furnace repair service begins with the symptoms you have noticed and a review of the relevant heating system components.",
  signs: ["The home does not warm as expected", "Heating cycles feel inconsistent", "The system has developed an unusual sound or smell"],
  overview: ["For a furnace request, describe whether heating has stopped, cycles have changed, or some rooms feel different. Share the brand and model if available and say whether the change affects the whole home. Symptoms are useful preparation for an inspection, not a remote diagnosis.", "If your equipment is a boiler or heat pump, choose that service instead, or tell the team you are unsure. Confirm support for your specific equipment, the findings and proposed repair before authorizing work. Furnace, boiler and heat-pump requests should not be treated as interchangeable."],
  relatedServiceIds: ["heating-maintenance", "heat-pumps", "boiler-repair"], problems: [], faqs: [visitFaq, { question: "Should I keep running a system with a new smell?", answer: "If you are concerned about safety, stop using the equipment and follow appropriate emergency guidance. A remote description cannot establish the cause." }],
  brandGroupIds: ["hvac"], mediaId: "realHeatingUnit", seo: { title: "Furnace Repair Services", description: "Explore furnace repair service from Apex Home Services, including common heating concerns and what a service visit may involve." }, status: "published",
});

const heatPumps = service({
  id: "heat-pumps", name: "Heat Pumps", slug: "heat-pumps", href: "/services/heating/heat-pumps", shortDescription: "Service considerations for year-round heat-pump systems.",
  summary: "Heat pumps support both heating and cooling, making whole-system context especially useful when performance changes.",
  description: "Heat-pump service can address performance concerns or help homeowners explore equipment options for year-round comfort.",
  signs: ["Heating or cooling performance has changed", "The system switches modes unexpectedly", "You are considering a heat-pump option for the home"],
  overview: ["Tell the team whether the concern occurs during heating, cooling or both, and whether you are requesting service for an existing heat pump or discussing new equipment. Include the brand and model if known, when the issue started and any recent service history.", "A heat-pump request can involve a different next step from a furnace or AC-only request. Ask the service professional to confirm equipment support, the relevant findings and the proposed scope. Installation planning, maintenance and fault repair should be discussed as separate requests."],
  relatedServiceIds: ["furnace-repair", "ac-installation", "heating-maintenance"], problems: [], faqs: [visitFaq, { question: "Are heat pumps only used for heating?", answer: "Many heat-pump systems can support both heating and cooling. The right application depends on the home and equipment configuration." }],
  brandGroupIds: ["hvac"], mediaId: "realHeatingUnitAlt", seo: { title: "Heat Pump Services", description: "Explore residential heat-pump service and equipment considerations with Apex Home Services." }, status: "published",
});

const heatingMaintenance = service({
  id: "heating-maintenance", name: "Heating Maintenance", slug: "heating-maintenance", href: "/services/heating/heating-maintenance", shortDescription: "Preventive seasonal heating-system attention.",
  summary: "A seasonal heating review can help homeowners understand observable system condition before regular cold-weather use.",
  description: "Heating maintenance provides a structured opportunity to review the system, discuss observations, and identify concerns that may deserve further service.",
  signs: ["A seasonal heating review is due", "System behavior has changed since last winter", "You want the equipment reviewed before regular use"],
  overview: ["When requesting seasonal heating maintenance, identify whether the home uses a furnace, boiler or heat pump, if you know. Mention the last service date and any current performance concern. If heating has failed, state that explicitly rather than describing the request only as routine maintenance.", "Confirm the maintenance scope for your specific equipment before a visit. The first-time maintenance offer lists furnace maintenance; eligibility for another type of equipment should be confirmed separately. If an inspection identifies repair work, discuss its scope and price separately from maintenance."],
  relatedServiceIds: ["furnace-repair", "boiler-repair", "heat-pumps"], problems: [], faqs: [visitFaq, { question: "Is maintenance the same as repair?", answer: "No. Maintenance is preventive attention. If a specific fault is found, repair options can be discussed separately." }],
  brandGroupIds: ["hvac"], mediaId: "realHeatingUnit", seo: { title: "Heating Maintenance Services", description: "Learn about seasonal residential heating maintenance and how to request a system review from Apex Home Services." }, status: "published",
});

const boilerRepair = service({
  id: "boiler-repair", name: "Boiler Repair", slug: "boiler-repair", href: "/services/heating/boiler-repair", shortDescription: "Professional review of residential boiler heating concerns.",
  summary: "If a boiler is not heating as expected, an inspection can help identify the relevant condition and available options.",
  description: "Boiler repair service begins with the symptoms you have noticed and a review of the relevant boiler system components.",
  signs: ["The home does not warm as expected", "The boiler cycles inconsistently or shuts off unexpectedly", "The system has developed an unusual sound, leak, or smell"],
  overview: ["For a boiler request, describe whether heat is absent, intermittent or uneven, and whether you have noticed a leak, shutdown or a change in sound. Include the equipment brand and model if available and say when the concern began. The team should confirm the equipment type rather than assume a furnace or heat-pump service is appropriate.", "Ask the service professional to explain the inspection findings, any proposed repair and the parts or further work involved before you approve a scope. Share your ZIP code so the team can confirm boiler-service availability for your location. A written description cannot establish the cause of a fault."],
  relatedServiceIds: ["furnace-repair", "heating-maintenance"], problems: [], faqs: [visitFaq, { question: "Should I keep running a boiler with a new leak or smell?", answer: "If you are concerned about safety, stop using the equipment and follow appropriate emergency guidance. A remote description cannot establish the cause." }],
  brandGroupIds: ["hvac"], mediaId: "realHeatingUnitAlt", seo: { title: "Boiler Repair Services", description: "Explore boiler repair service from Apex Home Services, including common boiler heating concerns and what a service visit may involve." }, status: "published",
});

// Appliance landing pages. Each one matches an ad group in the Google Ads keyword structure
// (docs/ADS_KEYWORD_STRUCTURE.md). Copy sticks to supplied facts: equipment catalog from
// appliance-repair.ts, the client-approved service-call terms, and no promise of timing,
// credentials, manufacturer authorization or warranty.
const applianceServiceCallFaq = {
  question: "How much does a service call cost?",
  answer: "Service calls start at $89, depending on your location. The diagnostic fee is credited toward the repair if you proceed with the repair the same day.",
} as const;
const applianceBrandFaq = {
  question: "Does the brand list mean factory-authorized service?",
  answer: "No. Brands We Service means Apex works on the listed brands; it does not claim manufacturer authorization, certification, dealership, partnership, or warranty authorization.",
} as const;
const applianceWarrantyFaq = {
  question: "My appliance is still under the manufacturer's warranty. Can Apex fix it?",
  answer: "If the appliance is still under the manufacturer's warranty, contact the manufacturer first so the repair is covered. Apex technicians handle out-of-warranty repairs.",
} as const;

const refrigeratorRepair = service({
  id: "refrigerator-repair", name: "Refrigerator & Freezer Repair", slug: "refrigerator-repair", href: "/services/appliance-repair/refrigerator-repair", shortDescription: "Inspection and repair options for refrigerators, freezers, ice makers and wine coolers.",
  summary: "When a refrigerator or freezer is not cooling, is leaking, or has stopped making ice, an inspection can help clarify what the appliance needs.",
  description: "Refrigerator and freezer service begins with the symptoms you have noticed and a review of the relevant parts of the appliance, including ice makers and wine or beverage coolers.",
  signs: ["The refrigerator or freezer is not as cold as it should be", "Water is leaking inside or underneath the appliance", "The ice maker has stopped making ice"],
  overview: ["When requesting refrigerator or freezer repair, say which compartment is affected, when the change began, and whether it is constant or comes and goes. Mention leaks, unusual sounds, frost buildup or an ice maker that has stopped, and note whether the unit is freestanding or built in. Those details help prepare for an inspection; they do not establish a diagnosis.", "Share the brand and model if you can find them, along with your ZIP code. The team confirms support for the specific appliance and location, then explains the findings and any repair options before approved work begins."],
  relatedServiceIds: ["appliance-repair", "washer-dryer-repair", "dishwasher-repair"], problems: [], faqs: [visitFaq, applianceServiceCallFaq, applianceWarrantyFaq, applianceBrandFaq],
  brandGroupIds: ["appliances", "premium-appliances"], mediaId: "realApplianceFridgeApex", seo: { title: "Refrigerator and Freezer Repair", description: "Request refrigerator, freezer, ice maker or wine cooler repair from Apex Home Services. Service calls start at $89 depending on location; ZIP availability is confirmed." }, status: "published",
});

const washerDryerRepair = service({
  id: "washer-dryer-repair", name: "Washer & Dryer Repair", slug: "washer-dryer-repair", href: "/services/appliance-repair/washer-dryer-repair", shortDescription: "Inspection and repair options for gas and electric washers and dryers.",
  summary: "When a washer will not drain or spin, or a dryer is not heating, an inspection can help clarify what the machine needs.",
  description: "Washer and dryer service begins with what the machine is doing and a review of the relevant components, for front-load and top-load washers and for gas and electric dryers.",
  signs: ["The washer does not drain or does not spin", "The dryer runs but does not heat", "Water is leaking, or the machine is making a new noise"],
  overview: ["For a washer or dryer request, describe what happens during the cycle: whether the washer fills, drains or spins, or whether the dryer turns but stays cold. Say whether the machine is gas or electric, front-load or top-load, and when the problem began. This is useful preparation for an inspection, not a remote diagnosis.", "Include the brand and model if available and your ZIP code. The team confirms support for the specific machine and location, then explains the findings and repair options before approved work begins."],
  relatedServiceIds: ["appliance-repair", "refrigerator-repair", "dishwasher-repair"], problems: [], faqs: [visitFaq, applianceServiceCallFaq, applianceWarrantyFaq, applianceBrandFaq],
  brandGroupIds: ["appliances", "premium-appliances"], mediaId: "realApplianceGeneric", seo: { title: "Washer and Dryer Repair", description: "Request washer or dryer repair from Apex Home Services for gas and electric machines. Service calls start at $89 depending on location; ZIP availability is confirmed." }, status: "published",
});

const dishwasherRepair = service({
  id: "dishwasher-repair", name: "Dishwasher Repair", slug: "dishwasher-repair", href: "/services/appliance-repair/dishwasher-repair", shortDescription: "Inspection and repair options for dishwashers that leak, do not drain or do not clean.",
  summary: "When a dishwasher leaks or leaves water behind, an inspection can help clarify what the appliance needs.",
  description: "Dishwasher service begins with the symptoms you have noticed and a review of the relevant parts of the appliance.",
  signs: ["Water stays in the bottom of the dishwasher after a cycle", "Water is leaking from the door or underneath", "The dishwasher does not start, clean or finish a cycle"],
  overview: ["For a dishwasher request, describe whether the water drains, whether it leaks and from where, and what the display or cycle does. Note when the change began. If there is water on the floor, say so; moisture location and timing are useful context for an inspection, not a remote diagnosis.", "Include the brand and model if available and your ZIP code. The team confirms support for the specific appliance and location, then explains the findings and repair options before approved work begins."],
  relatedServiceIds: ["appliance-repair", "refrigerator-repair", "oven-range-repair"], problems: [], faqs: [visitFaq, applianceServiceCallFaq, applianceWarrantyFaq, applianceBrandFaq],
  brandGroupIds: ["appliances", "premium-appliances"], mediaId: "realApplianceGeneric", seo: { title: "Dishwasher Repair", description: "Request dishwasher repair from Apex Home Services for drainage, leaks and cycle problems. Service calls start at $89 depending on location; ZIP availability is confirmed." }, status: "published",
});

const ovenRangeRepair = service({
  id: "oven-range-repair", name: "Oven, Range & Cooktop Repair", slug: "oven-range-repair", href: "/services/appliance-repair/oven-range-repair", shortDescription: "Inspection and repair options for ovens, ranges, cooktops, range hoods and microwaves.",
  summary: "When an oven is not heating, or a range, cooktop, hood or microwave stops working as expected, an inspection can help clarify what the appliance needs.",
  description: "Cooking-appliance service covers gas, electric and induction ranges and cooktops, wall and double ovens, range hoods, and built-in or over-the-range microwaves.",
  signs: ["The oven does not heat, or heats unevenly", "A burner or cooktop element does not work", "The range hood or microwave has stopped working"],
  overview: ["For an oven, range or cooktop request, say whether it is gas, electric or induction, which part is affected (oven, burner, element, hood or microwave), and when the problem began. If you smell gas, stop using the appliance and follow appropriate emergency guidance; a remote description cannot establish the cause.", "Include the brand and model if available and your ZIP code. The team confirms support for the specific appliance and location, then explains the findings and repair options before approved work begins."],
  relatedServiceIds: ["appliance-repair", "refrigerator-repair", "dishwasher-repair"], problems: [], faqs: [visitFaq, applianceServiceCallFaq, applianceWarrantyFaq, applianceBrandFaq],
  brandGroupIds: ["appliances", "premium-appliances"], mediaId: "realApplianceOven", seo: { title: "Oven, Range and Cooktop Repair", description: "Request oven, range, cooktop, range hood or microwave repair from Apex Home Services. Service calls start at $89 depending on location; ZIP availability is confirmed." }, status: "published",
});

const commercialEquipmentRepair = service({
  id: "commercial-equipment-repair", name: "Commercial Equipment Repair", slug: "commercial-equipment-repair", href: "/services/appliance-repair/commercial-equipment-repair", shortDescription: "Inspection and repair options for commercial refrigeration, ice machines and cooking equipment.",
  summary: "When commercial refrigeration, an ice machine or cooking equipment stops working, clear details about the equipment help the team understand the request.",
  description: "Commercial service covers reach-in and food-truck refrigerators and freezers, walk-in coolers and freezers, ice machines, commercial ovens and cooking equipment such as pizza ovens and griddles, and frozen beverage dispensers.",
  signs: ["A cooler or freezer is not holding temperature", "An ice machine has stopped making ice", "Cooking equipment such as an oven or griddle is not heating"],
  overview: ["For a commercial request, describe the type of business, which piece of equipment is affected, what it is doing, and when the problem began. Say whether stored product is at risk and include the brand and model if you can find them. Those details help prepare for an inspection; they do not establish a diagnosis.", "Include your ZIP code. The team confirms support for the specific equipment and location, then explains the findings and repair options before approved work begins. Scope and cost are confirmed with you before work is approved."],
  relatedServiceIds: ["appliance-repair", "refrigerator-repair"], problems: [], faqs: [visitFaq, { question: "Can I request commercial service outside business hours?", answer: "You can submit a request online at any time. Phone hours are Monday to Friday, 9 AM to 6 PM Eastern Time." }, applianceBrandFaq],
  brandGroupIds: [], mediaId: "realApplianceGeneric", seo: { title: "Commercial Refrigeration and Equipment Repair", description: "Request commercial refrigerator, freezer, walk-in cooler, ice machine or cooking equipment repair from Apex Home Services. ZIP availability is confirmed." }, status: "published",
});

const coolingProblems: readonly ServiceProblem[] = [
  { id: "weak-cooling", label: "The home is not cooling well", description: "Weak or uneven cooling can have multiple possible service areas.", href: acRepair.href },
  { id: "cooling-noise", label: "The system sounds different", description: "New noise is useful context for a professional inspection, not a remote diagnosis.", href: acRepair.href },
  { id: "seasonal-cooling", label: "I want a seasonal system review", description: "Preventive attention can help you understand observable system condition.", href: acMaintenance.href },
  { id: "new-cooling", label: "I am considering new equipment", description: "Start with a discussion of the home, current system, and comfort priorities.", href: acInstallation.href },
];

export const primaryServices: readonly ServiceCategory[] = [
  {
    id: "appliance-repair", name: "Appliance Repair", slug: "appliance-repair", href: "/services/appliance-repair", shortDescription: "Professional diagnostic service for household appliances.",
    description: "Apex Home Services works on a confirmed range of standard and premium appliance brands. Service begins with the appliance, symptoms, and a careful review of possible next steps.", mediaId: "realApplianceOven", cardMediaId: "realApplianceOvenCard", brandGroupIds: ["appliances", "premium-appliances"], children: [refrigeratorRepair, washerDryerRepair, dishwasherRepair, ovenRangeRepair, commercialEquipmentRepair], layout: "image-led", status: "published",
    problems: [
      { id: "appliance-not-cooling", label: "An appliance is not cooling", description: "Cooling changes can justify a professional appliance inspection.", href: "/services/appliance-repair" },
      { id: "appliance-not-starting", label: "An appliance is not starting", description: "Power and operating symptoms can have several possible service areas.", href: "/services/appliance-repair" },
      { id: "appliance-noise", label: "An appliance is making unusual noise", description: "The sound and when it occurs are useful details for a service request.", href: "/services/appliance-repair" },
      { id: "appliance-leak", label: "An appliance appears to be leaking", description: "Moisture location and timing can help prepare for an inspection.", href: "/services/appliance-repair" },
    ],
    faqs: [visitFaq, { question: "Does the brand list mean factory-authorized service?", answer: "No. Brands We Service means Apex works on the listed brands; it does not claim manufacturer authorization, certification, dealership, partnership, or warranty authorization." }],
    seo: { title: "Appliance Repair Services", description: "Explore appliance repair service from Apex Home Services, supported brand categories, common service situations, and how to request an inspection." },
  },
  {
    id: "cooling", name: "Cooling", slug: "cooling", href: "/services/cooling", shortDescription: "Cooling diagnostics, repair, installation, maintenance, and replacement.",
    description: "Residential cooling service built around clear symptoms, careful inspection, and practical discussions about repair, care, or equipment options.", mediaId: "realAcCleaning", brandGroupIds: ["hvac"], children: [acRepair, acInstallation, acMaintenance, acReplacement], problems: coolingProblems, layout: "image-led", status: "published",
    faqs: [visitFaq, { question: "Do cooling symptoms identify the exact problem?", answer: "No. Similar symptoms can have different causes, so an inspection may be appropriate before choosing a service path." }],
    seo: { title: "Residential Cooling Services", description: "Browse AC repair, installation, maintenance, and replacement services from Apex Home Services." },
  },
  {
    id: "heating", name: "Heating", slug: "heating", href: "/services/heating", shortDescription: "Furnace and boiler repair, heat-pump service, and seasonal heating maintenance.",
    description: "Heating service for changing performance, preventive seasonal attention, and thoughtful equipment discussions.", mediaId: "realHeatingUnit", cardMediaId: "realHeatingUnitCard", brandGroupIds: ["hvac"], children: [furnaceRepair, heatPumps, heatingMaintenance, boilerRepair], layout: "technical", status: "published",
    problems: [
      { id: "no-heat", label: "The home is not heating", description: "A heating inspection can help clarify the relevant system condition.", href: furnaceRepair.href },
      { id: "heating-noise", label: "The heating system sounds different", description: "New sounds are useful service context but not a remote diagnosis.", href: furnaceRepair.href },
      { id: "seasonal-heating", label: "I want a seasonal heating review", description: "Preventive attention can support a clearer understanding of the system.", href: heatingMaintenance.href },
    ],
    faqs: [visitFaq, { question: "Can heating concerns be diagnosed from a description alone?", answer: "No. The description helps prepare for service, but confirming a condition generally requires inspection." }],
    seo: { title: "Residential Heating Services", description: "Request furnace or boiler repair, heat-pump service, or heating maintenance. Apex confirms service and ZIP availability in select Northeast counties." },
  },
  {
    id: "water-heater-repair", name: "Water Heater Repair", slug: "water-heater-repair", href: "/services/water-heater-repair", shortDescription: "Water-heater diagnostics and repair service from local professionals.",
    description: "Water-heater service can focus on understanding the concern, reviewing accessible equipment conditions, and explaining available next steps.", mediaId: "realWaterHeater", cardMediaId: "realWaterHeaterCard", brandGroupIds: [], children: [], layout: "directory", status: "published",
    problems: [
      { id: "no-hot-water", label: "Hot water is inconsistent", description: "A water-heater inspection may be a useful place to begin.", href: "/services/water-heater-repair" },
      { id: "water-heater-noise", label: "The water heater sounds or smells different", description: "New sounds or smells are useful service context, not a remote diagnosis.", href: "/services/water-heater-repair" },
      { id: "water-heater-moisture", label: "There is moisture near the water heater", description: "Moisture can have different sources and should be inspected before drawing a conclusion.", href: "/services/water-heater-repair" },
    ],
    faqs: [visitFaq, { question: "Does moisture always mean the tank is leaking?", answer: "Not always. Moisture can have different sources, and the equipment area should be inspected before drawing a conclusion." }],
    seo: { title: "Water Heater Repair Services", description: "Explore residential water-heater repair from Apex Home Services for inconsistent hot water, equipment concerns, and informed next-step planning." },
  },
];

export const allServices = primaryServices.flatMap((category) => category.children);
export const customerProblems = [
  ...primaryServices.flatMap((category) => category.problems),
  { id: "other", label: "Something else", description: "Book now and describe what you are noticing.", href: "/?book=1" },
] as const;

const homepageProblemIds = new Set(["appliance-not-cooling", "weak-cooling", "no-heat", "no-hot-water", "other"]);
export const homepageProblems = customerProblems.filter((problem) => homepageProblemIds.has(problem.id));

export const serviceVisitSteps = [
  { number: "01", title: "Understand the issue", description: "Start with what you have noticed and the context around it." },
  { number: "02", title: "Inspect the relevant system", description: "Review the accessible equipment or appliance related to the request." },
  { number: "03", title: "Explain the findings", description: "Discuss observations in clear homeowner language." },
  { number: "04", title: "Review service options", description: "Consider available next steps before work is approved." },
  { number: "05", title: "Perform approved work", description: "Proceed with the agreed scope where applicable." },
] as const;

export function getServiceCategory(slug: string) {
  return primaryServices.find((category) => category.slug === slug);
}

export function getService(categorySlug: string, serviceSlug: string) {
  return getServiceCategory(categorySlug)?.children.find((item) => item.slug === serviceSlug);
}

export function getServiceById(id: string) {
  return allServices.find((item) => item.id === id) ?? primaryServices.find((item) => item.id === id);
}

export const completedServicePaths = [
  "/services",
  ...primaryServices.map((category) => category.href),
  ...allServices.map((item) => item.href),
] as const;
