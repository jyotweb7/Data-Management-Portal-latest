'use client';

import { useState } from 'react';
import { UploadCloud, CheckCircle } from 'lucide-react';

export default function UploadDesign({ 
  onFileSelect, 
  onNameChange, 
  onModeChange, 
  onTableSelect,
  onStart, 
  tableName, 
  uploadType,
  existingTables,
  isLoading = false
}: {
  onFileSelect: (f: File) => void,
  onNameChange: (s: string) => void,
  onModeChange: (s: 'new' | 'append' | 'overwrite') => void,
  onTableSelect: (id: string) => void,
  onStart: () => void,
  tableName: string, // Acts as new name OR selected table ID
  uploadType: 'new' | 'append' | 'overwrite',
  existingTables: { id: string; name: string; display_name: string | null }[],
  isLoading?: boolean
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
        <h1 className="text-3xl font-bold text-gray-900 mb-2">Upload Data</h1>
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

             {/* Import Mode */}
             <div>
               <label className="block text-sm font-semibold text-gray-900 mb-3">Import Mode</label>
               <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                 <label className={`
                    relative flex flex-col p-4 border rounded-lg cursor-pointer transition-colors
                    ${uploadType === 'new' ? 'border-orange-500 bg-orange-50' : 'border-gray-200 hover:border-orange-200'}
                 `}>
                   <input 
                     type="radio" 
                     name="uploadType" 
                     className="absolute invisible"
                     checked={uploadType === 'new'}
                     onChange={() => onModeChange('new')}
                   />
                   <span className={`text-sm font-bold mb-1 ${uploadType === 'new' ? 'text-orange-900' : 'text-gray-900'}`}>Add New Record</span>
                   <span className={`text-xs ${uploadType === 'new' ? 'text-orange-700' : 'text-gray-500'}`}>Create a new source table</span>
                 </label>
                 
                 <label className={`
                    relative flex flex-col p-4 border rounded-lg cursor-pointer transition-colors
                    ${uploadType === 'append' ? 'border-orange-500 bg-orange-50' : 'border-gray-200 hover:border-orange-200'}
                 `}>
                   <input 
                     type="radio" 
                     name="uploadType" 
                     className="absolute invisible"
                     checked={uploadType === 'append'}
                     onChange={() => onModeChange('append')}
                   />
                   <span className={`text-sm font-bold mb-1 ${uploadType === 'append' ? 'text-orange-900' : 'text-gray-900'}`}>Append</span>
                   <span className={`text-xs ${uploadType === 'append' ? 'text-orange-700' : 'text-gray-500'}`}>Add to existing source</span>
                 </label>

                 <label className={`
                    relative flex flex-col p-4 border rounded-lg cursor-pointer transition-colors
                    ${uploadType === 'overwrite' ? 'border-orange-500 bg-orange-50' : 'border-gray-200 hover:border-orange-200'}
                 `}>
                   <input 
                     type="radio" 
                     name="uploadType" 
                     className="absolute invisible"
                     checked={uploadType === 'overwrite'}
                     onChange={() => onModeChange('overwrite')}
                   />
                   <span className={`text-sm font-bold mb-1 ${uploadType === 'overwrite' ? 'text-orange-900' : 'text-gray-900'}`}>Overwrite</span>
                   <span className={`text-xs ${uploadType === 'overwrite' ? 'text-orange-700' : 'text-gray-500'}`}>Replace existing source</span>
                 </label>
               </div>
            </div>
            
            {/* Dynamic Input based on Mode */}
            {uploadType === 'new' ? (
                <div>
                  <label className="block text-sm font-semibold text-gray-900 mb-2">New Dataset Name</label>
                  <input 
                    type="text" 
                    value={tableName}
                    onChange={(e) => onNameChange(e.target.value)}
                    placeholder="Sales_Data_Q4_2023"
                    className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500"
                  />
                  <p className="text-xs text-gray-400 mt-1">This will be the table name in the master database.</p>
                </div>
            ) : (
                <div>
                   <label className="block text-sm font-semibold text-gray-900 mb-2">Select Existing Source</label>
                   <select
                      value={tableName} // Here tableName holds the ID
                      onChange={(e) => onTableSelect(e.target.value)}
                      className="w-full p-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-orange-500 focus:border-orange-500 bg-white"
                   >
                     <option value="">-- Select a source --</option>
                     {existingTables.map(t => (
                        <option key={t.id} value={t.id}>{t.display_name || t.name} ({t.name})</option>
                     ))}
                   </select>
                   <p className="text-xs text-gray-400 mt-1">
                     {uploadType === 'append' 
                        ? 'Data will be added to this source. Duplicates within this file will be skipped if they match existing.'
                        : 'WARNING: All existing data in this source will be PERMANENTLY DELETED before upload.'}
                   </p>
                </div>
            )}

            <div className="pt-4 border-t border-gray-100">
               <button 
                  onClick={onStart}
                  disabled={!selectedFileName || !tableName || isLoading}
                  className="w-full py-3 bg-orange-500 hover:bg-orange-600 text-white font-semibold rounded-lg shadow-sm disabled:opacity-50 disabled:cursor-not-allowed transition-colors flex justify-center items-center"
               >
                 {isLoading ? (
                    <div className="flex space-x-1">
                        <div className="w-2 h-2 bg-white rounded-full animate-bounce [animation-delay:-0.3s]"></div>
                        <div className="w-2 h-2 bg-white rounded-full animate-bounce [animation-delay:-0.15s]"></div>
                        <div className="w-2 h-2 bg-white rounded-full animate-bounce"></div>
                    </div>
                 ) : (
                    uploadType === 'overwrite' ? 'Overwrite & Start Processing' : 'Start Processing'
                 )}
               </button>
            </div>
      </div>
    </div>
    </div>
    </div>
  );
}
