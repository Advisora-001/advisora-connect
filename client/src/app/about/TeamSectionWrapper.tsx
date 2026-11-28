"use client";

import dynamic from 'next/dynamic';

const TeamSectionWrapper = dynamic(() => import('./TeamSection'), {
  ssr: false,
  loading: () => (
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
          {[1, 2, 3].map((i) => (
            <div key={i} className="bg-white rounded-xl shadow-lg border-2 border-primary/10 p-6 animate-pulse">
              <div className="flex flex-col items-center text-center">
                <div className="w-24 h-24 rounded-full overflow-hidden mb-4 border-2 border-primary/20 bg-gray-100"></div>
                <div className="h-5 bg-gray-100 rounded w-3/4 mb-2"></div>
                <div className="h-4 bg-gray-100 rounded w-1/2 mb-2"></div>
                <div className="h-4 bg-gray-100 rounded w-1/3 mb-4"></div>
                <div className="h-4 bg-gray-100 rounded w-1/4"></div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  ),
});

export default TeamSectionWrapper;
