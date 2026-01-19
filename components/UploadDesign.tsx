'use client';

import { useState } from 'react';
import { UploadCloud, CheckCircle } from 'lucide-react';

export default function UploadDesign({ 
  onFileSelect, 
  onNameChange, 
  onModeChange, 
  onStart, 
  tableName, 
  importMode 
}: {
  onFileSelect: (f: File) => void,
  onNameChange: (s: string) => void,
  onModeChange: (s: 'append' | 'overwrite') => void,
  onStart: () => void,
  tableName: string,
  importMode: 'append' | 'overwrite'
}) {
  const [dragActive, setDragActive] = useState(false);
  const [selectedFileName, setSelectedFileName] = useState('');

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      setSelectedFileName(file.name);
      onFileSelect(file);
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    e.preventDefault();
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setSelectedFileName(file.name);
      onFileSelect(file);
    }
  };

  return (
    <div className="bg-gray-50 min-h-screen p-8 font-sans flex flex-col items-center pt-20">
      
      <div className="w-full max-w-3xl">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Upload New Dataset</h1>
        <p className="text-gray-500 mb-8">Import CSV, Excel, or JSON files to begin ingestion processing.</p>
        
        <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-8">
          
          {/* Drop Zone */}
          <div 
            className={`
              border-2 border-dashed rounded-xl p-12 flex flex-col items-center justify-center transition-colors
              ${dragActive ? 'border-orange-500 bg-orange-50' : 'border-gray-200 bg-gray-50'}
              ${selectedFileName ? 'border-green-500 bg-green-50' : ''}
            `}
            onDragEnter={handleDrag}
            onDragLeave={handleDrag}
            onDragOver={handleDrag}
            onDrop={handleDrop}
          >
             <input 
                id="file-upload" 
                type="file" 
                className="hidden" 
                onChange={handleChange} 
                accept=".csv,.xlsx,.xls,.json"
             />
             
             {selectedFileName ? (
               <div className="text-center">
                 <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mb-4 mx-auto">
                   <CheckCircle className="w-8 h-8" />
                 </div>
                 <p className="text-lg font-medium text-gray-900">{selectedFileName}</p>
                 <p className="text-sm text-gray-500 mt-1">Ready to upload</p>
                 <button 
                    onClick={() => document.getElementById('file-upload')?.click()}
                    className="text-sm text-green-600 hover:underline mt-2"
                 >
                   Change file
                 </button>
               </div>
             ) : (
               <div className="text-center">
                 <div className="w-16 h-16 bg-orange-100 text-orange-500 rounded-full flex items-center justify-center mb-4 mx-auto">
                   <UploadCloud className="w-8 h-8" />
                 </div>
                 <p className="text-lg font-medium text-gray-900">
                   <label htmlFor="file-upload" className="cursor-pointer hover:underline">Click to upload</label> or drag and drop
                 </p>
                 <p className="text-sm text-gray-400 mt-2">CSV, XLSX, or JSON (max. 50MB)</p>
               </div>
             )}
          </div>

          {/* Form Fields */}
          <div className="mt-8 space-y-6">
            
            {/* Dataset Name */}
            <div>
              <label className="block text-sm font-semibold text-gray-900 mb-2">Dataset Name</label>
              <input 
                type="text" 
                value={tableName}
                onChange={(e) => onNameChange(e.target.value)}
                placeholder="Sales_Data_Q4_2023"
                className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
              />
              <p className="text-xs text-gray-400 mt-1">This will be the table name in the master database.</p>
            </div>

            {/* Import Handling */}
            <div>
               <label className="block text-sm font-semibold text-gray-900 mb-3">Import Handling</label>
               <div className="flex gap-6">
                 <label className="flex items-center cursor-pointer">
                   <input 
                     type="radio" 
                     name="importMode" 
                     checked={importMode === 'append'}
                     onChange={() => onModeChange('append')}
                     className="w-5 h-5 text-orange-500 border-gray-300 focus:ring-orange-500"
                   />
                   <span className="ml-2 text-gray-700">Append to existing records</span>
                 </label>
                 <label className="flex items-center cursor-pointer">
                   <input 
                     type="radio" 
                     name="importMode" 
                     checked={importMode === 'overwrite'}
                     onChange={() => onModeChange('overwrite')}
                     className="w-5 h-5 text-orange-500 border-gray-300 focus:ring-orange-500"
                   />
                   <span className="ml-2 text-gray-700">Overwrite existing table</span>
                 </label>
               </div>
            </div>

            <div className="pt-4 border-t border-gray-100">
               <button 
                  onClick={onStart}
                  disabled={!selectedFileName || !tableName}
                  className="w-full py-3 bg-orange-500 hover:bg-orange-600 text-white font-semibold rounded-lg shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
               >
                 Start Processing
               </button>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
}
