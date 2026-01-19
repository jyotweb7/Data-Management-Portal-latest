'use client';

import Link from 'next/link';

export default function Home() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <div className="bg-white p-6 rounded-lg shadow">
        <h3 className="text-lg font-medium text-gray-900">Quick Actions</h3>
        <div className="mt-4 space-y-4">
          <Link href="/tables/new" className="block w-full text-center px-4 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-orange-600 hover:bg-orange-700">
            Upload New Dataset
          </Link>
          <Link href="/master" className="block w-full text-center px-4 py-2 border border-orange-200 rounded-lg shadow-sm text-sm font-medium text-orange-600 bg-white hover:bg-orange-50">
            View Master Data
          </Link>
        </div>
      </div>

      <div className="bg-white p-6 rounded-lg shadow">
        <h3 className="text-lg font-medium text-gray-900">System Status</h3>
        <dl className="mt-4 grid grid-cols-1 gap-4">
          <div className="flex justify-between">
            <dt className="text-sm font-medium text-gray-500">Database Connection</dt>
            <dd className="text-sm font-bold text-green-600">Active</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-sm font-medium text-gray-500">Upload Sessions</dt>
            <dd className="text-sm text-gray-900">Ready</dd>
          </div>
        </dl>
      </div>
    </div>
  )
}
