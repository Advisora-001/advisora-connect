// TeamSection - Client Component for interactive team member cards
"use client";

import React, { useState } from 'react';

interface TeamMember {
  name: string;
  role: string;
  photo: string;
  shortBio: string;
  fullBio: string;
}

const teamMembers: TeamMember[] = [
  {
    name: "Adejumoke Ajala",
    role: "Founder & CEO",
    photo: "/Adejumoke-ajala.jpeg",
    shortBio: "Nigerian legal practitioner with over 20 years experience in corporate law and business advisory. LL.M from Boston University.",
    fullBio: "Her experience spans corporate strategy, regulatory compliance, risk management, entrepreneurship and organisational development. Senior Vice President, Site Acquisition (SAQ) and Administration, providing strategic leadership and managing multidisciplinary teams. She brings a blend of legal expertise, corporate leadership and a practical, solution-oriented approach to business growth."
  },
  {
    name: "Afeez Adebimpe, ACA, ACTI",
    role: "Finance Executive & Strategic Business Advisor",
    photo: "/Afeez-adebimpe.jpeg",
    shortBio: "Finance executive with over a decade of experience in financial leadership and governance.",
    fullBio: "Having worked across three of the Big Four accounting firms and senior corporate roles, he has supported organisations across multiple sectors including financial services, aviation, telecommunications, healthcare, fintech and energy. Formerly Deputy Director, Group Finance Control at Finchglow Holdings and current Finance Leader for the TTS Nigeria Program. Also Partner at ASC Chartered Accountants and Co-Founder of SyncTax Technology Limited."
  },
  {
    name: "Fejiro Enemodia",
    role: "Chief Technology Officer",
    photo: "/Fejiro-enemodia.jpg",
    shortBio: "Leading the platform's digital infrastructure and technical operations.",
    fullBio: "Responsible for building, maintaining and improving the platform's digital infrastructure. Ensuring seamless user experience, system reliability and efficient access to legal professionals through innovative technology solutions."
  }
];

export default function TeamSection() {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);

  return (
    <section className="py-16 md:py-24 bg-white">
      <div className="max-w-6xl mx-auto px-4">
        <div className="text-center mb-12">
          <h2 className="text-3xl md:text-4xl font-bold text-accent">
            Meet Our Team
          </h2>
          <p className="text-gray-600 mt-3 max-w-2xl mx-auto">
            Our experienced team of legal professionals, finance experts, and technology leaders is committed to connecting Africa with trusted legal expertise.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {teamMembers.map((member, index) => (
            <div key={index} className="bg-white rounded-xl shadow-lg border-2 border-primary/10 p-6 hover:shadow-xl transition-shadow">
              <div className="flex flex-col items-center text-center">
                <div className="w-24 h-24 rounded-full overflow-hidden mb-4 border-2 border-accent">
                  <img
                    src={member.photo}
                    alt={member.name}
                    className="w-full h-full object-cover"
                  />
                </div>
                <h3 className="text-xl font-bold text-accent mb-1">{member.name}</h3>
                <p className="text-[#C5A55A] font-semibold mb-2">{member.role}</p>
                <p className="text-gray-600 text-sm mb-2">{member.shortBio}</p>
                <button 
                  onClick={() => setExpandedIndex(expandedIndex === index ? null : index)}
                  className="text-[#C5A55A] text-sm font-medium hover:underline"
                >
                  {expandedIndex === index ? "Read less" : "Read more"}
                </button>
                {expandedIndex === index && (
                  <div className="mt-3 text-gray-600 text-sm">
                    <p>{member.fullBio}</p>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
