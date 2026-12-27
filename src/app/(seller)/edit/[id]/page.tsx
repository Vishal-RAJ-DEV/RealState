'use client';

import { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Image from 'next/image';
import { motion } from 'framer-motion';
import {
  ArrowLeft, Upload, X, Home, Building2, Users,
  Check, Loader2, Save,
} from 'lucide-react';
import { useApp } from '@/store/PropertyContext';
import { plotAmenitiesList, flatAmenitiesList, pgAmenitiesList, areaUnits } from '@/data/properties';
import { areaLabel, listingStatuses, statusLabels } from '@/lib/listing-values';
import type { Property } from '@/types';

// The API treats omitted fields as unchanged and explicit nulls as clears.
function changedFields(original: object, next: Record<string, unknown>) {
  const previous = new Map(Object.entries(original));
  return Object.fromEntries(Object.entries(next).filter(([key, value]) =>
    JSON.stringify(value ?? null) !== JSON.stringify(previous.get(key) ?? null)
  ));
}

function getAmenityList(type: string) {
  switch (type) {
    case 'PLOT': return plotAmenitiesList;
    case 'FLAT': return flatAmenitiesList;
    case 'PG_ROOM': return pgAmenitiesList;
    default: return [];
  }
}

type EditPropertyPageProps = {
  params: { id: string };
};

export default function EditPropertyPage({ params }: EditPropertyPageProps) {
  const router = useRouter();
  const { updateProperty, fetchPropertyById } = useApp();
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState('');

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [price, setPrice] = useState('');
  const [city, setCity] = useState('');
  const [locality, setLocality] = useState('');
  const [address, setAddress] = useState('');
  const [images, setImages] = useState<string[]>([]);
  const [selectedAmenities, setSelectedAmenities] = useState<string[]>([]);
  const original = useRef<Property | null>(null);
  const [status, setStatus] = useState<Property['status']>('ACTIVE');
  const [propertyType, setPropertyType] = useState('');
  const [listingFor, setListingFor] = useState<'SALE' | 'RENT'>('SALE');

  const [plotForm, setPlotForm] = useState({
    plotType: 'RESIDENTIAL',
    area: '',
    areaUnit: 'SQ_YARD',
    length: '',
    width: '',
    boundaryWall: false,
    waterAvailable: false,
  });

  const [flatForm, setFlatForm] = useState({
    bedrooms: 1,
    bathrooms: 1,
    carpetArea: '',
    builtUpArea: '',
    areaUnit: 'SQ_FT',
    floor: '',
    totalFloors: '',
    furnished: '',
    facing: '',
    age: '',
  });

  const [pgForm, setPgForm] = useState({
    areaUnit: 'SQ_FT',
    sharingType: 'SINGLE',
    totalBeds: '',
    availableBeds: '',
    genderPreference: 'ANY',
    securityDeposit: '',
  });

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      const property = await fetchPropertyById(params.id, true);
      if (!property) {
        setNotFound(true);
        setLoading(false);
        return;
      }

      original.current = property;
      setTitle(property.title);
      setDescription(property.description);
      setPrice(String(property.price));
      setCity(property.city);
      setLocality(property.locality);
      setAddress(property.address || '');
      setImages(property.images || []);
      setSelectedAmenities(property.amenities || []);
      setStatus(property.status);
      setPropertyType(property.type);
      setListingFor(property.listingType === 'Sale' ? 'SALE' : 'RENT');

      if (property.type === 'PLOT' && property.details && 'plotType' in property.details) {
        const d = property.details;
        setPlotForm({
          plotType: d.plotType,
          area: String(d.area),
          areaUnit: d.areaUnit,
          length: d.length ? String(d.length) : '',
          width: d.width ? String(d.width) : '',
          boundaryWall: d.boundaryWall,
          waterAvailable: d.waterAvailable,
        });
      }

      if (property.type === 'FLAT' && property.details && 'bedrooms' in property.details) {
        const d = property.details;
        setFlatForm({
          bedrooms: d.bedrooms,
          bathrooms: d.bathrooms,
          carpetArea: d.carpetArea ? String(d.carpetArea) : '',
          builtUpArea: d.builtUpArea ? String(d.builtUpArea) : '',
          areaUnit: d.areaUnit || 'SQ_FT',
          floor: d.floor != null ? String(d.floor) : '',
          totalFloors: d.totalFloors ? String(d.totalFloors) : '',
          furnished: d.furnished || '',
          facing: d.facing || '',
          age: d.age != null ? String(d.age) : '',
        });
      }

      if (property.type === 'PG_ROOM' && property.details && 'sharingType' in property.details) {
        const d = property.details;
        setPgForm({
          areaUnit: d.areaUnit || 'SQ_FT',
          sharingType: d.sharingType,
          totalBeds: d.totalBeds ? String(d.totalBeds) : '',
          availableBeds: d.availableBeds != null ? String(d.availableBeds) : '',
          genderPreference: d.genderPreference,
          securityDeposit: d.securityDeposit != null ? String(d.securityDeposit) : '',
        });
      }

      setLoading(false);
    };
    load();
  }, [params.id, fetchPropertyById]);

  const toggleAmenity = (amenity: string) => {
    setSelectedAmenities(prev =>
      prev.includes(amenity) ? prev.filter(a => a !== amenity) : [...prev, amenity]
    );
  };

  const handleImageUpload = async () => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*';
    input.multiple = true;
    input.onchange = async () => {
      const files = Array.from(input.files || []);
      const uploadPromises = files.map(async (file) => {
        const body = new FormData();
        body.append('file', file);
        const res = await fetch('/api/upload', { method: 'POST', body });
        if (res.ok) {
          const data = await res.json();
          return data.url;
        }
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Upload failed');
      });
      try {
        const urls = await Promise.all(uploadPromises);
        const validUrls = urls.filter(Boolean) as string[];
        setImages(prev => [...prev, ...validUrls].slice(0, 8));
        setSubmitError('');
      } catch (error: any) {
        setSubmitError(error?.message || 'Image upload failed.');
      }
    };
    input.click();
  };

  const removeImage = (index: number) => {
    setImages(prev => prev.filter((_, i) => i !== index));
  };

  const buildPayload = (property: Property) => {
    const changes = changedFields(property, {
      title, description, city, locality, address: address.trim(), images, status,
      amenities: selectedAmenities,
      ...(property.type === 'PG_ROOM' ? {} : { price: Number(price) }),
    });
    const optionalNumber = (value: string) => value === '' ? null : Number(value);
    let fields: Record<string, unknown>;
    if (property.type === 'PLOT') {
      fields = {
        plotType: plotForm.plotType,
        area: Number(plotForm.area),
        length: optionalNumber(plotForm.length),
        width: optionalNumber(plotForm.width),
        boundaryWall: plotForm.boundaryWall,
        waterAvailable: plotForm.waterAvailable,
      };
    } else if (property.type === 'FLAT') {
      fields = {
        bedrooms: flatForm.bedrooms,
        bathrooms: flatForm.bathrooms,
        carpetArea: optionalNumber(flatForm.carpetArea),
        builtUpArea: optionalNumber(flatForm.builtUpArea),
        floor: optionalNumber(flatForm.floor),
        totalFloors: optionalNumber(flatForm.totalFloors),
        furnished: flatForm.furnished || null,
        facing: flatForm.facing || null,
        age: optionalNumber(flatForm.age),
      };
    } else {
      fields = {
        monthlyRent: Number(price),
        sharingType: pgForm.sharingType,
        genderPreference: pgForm.genderPreference,
        totalBeds: optionalNumber(pgForm.totalBeds),
        availableBeds: optionalNumber(pgForm.availableBeds),
        securityDeposit: optionalNumber(pgForm.securityDeposit),
      };
    }
    const details = changedFields(property.details ?? {}, fields);
    if (Object.keys(details).length) changes.details = details;
    return changes;
  };

  const handleSubmit = async () => {
    setIsSubmitting(true);
    setSubmitError('');
    try {
      if (!original.current) throw new Error('Reload this listing before editing.');
      const changes = buildPayload(original.current);
      if (Object.keys(changes).length) await updateProperty(params.id, changes);
      router.push('/dashboard');
    } catch (error: any) {
      setSubmitError(error?.message || 'Failed to update property.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-cream flex items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-charcoal/40" />
      </main>
    );
  }

  if (notFound) {
    return (
      <main className="min-h-screen bg-cream flex items-center justify-center">
        <div className="text-center">
          <h2 className="font-serif text-2xl text-charcoal mb-4">Property not found</h2>
          <button onClick={() => router.push('/dashboard')} className="bg-crimson text-white px-6 py-2.5 rounded font-medium">
            Go to Dashboard
          </button>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-cream">
      <div className="fixed top-0 left-0 right-0 z-50 bg-cream/95 backdrop-blur-md border-b border-border-subtle">
        <div className="w-full px-4 sm:px-6 lg:px-10">
          <div className="flex items-center justify-between h-16">
            <button
              onClick={() => router.back()}
              className="flex items-center gap-2 text-sm font-medium text-charcoal hover:text-crimson transition-colors"
            >
              <ArrowLeft size={18} />
              <span className="hidden sm:inline">Back</span>
            </button>
            <h1 className="font-serif text-lg sm:text-xl text-charcoal">Edit Property</h1>
            <div className="w-20" />
          </div>
        </div>
      </div>

      <div className="pt-20 pb-48 lg:pb-32 px-4 sm:px-6 lg:px-10">
        <div className="max-w-2xl mx-auto space-y-6">
          <div>
            <label className="block text-sm font-medium text-charcoal mb-2">Property Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full h-12 px-4 bg-white border border-border-subtle rounded-lg text-charcoal outline-none focus:border-charcoal transition-colors"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-charcoal mb-2">{listingFor === 'RENT' ? 'Monthly Rent (₹)' : 'Total Price (₹)'}</label>
              <input
                type="number"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full h-12 px-4 bg-white border border-border-subtle rounded-lg text-charcoal outline-none focus:border-charcoal transition-colors"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal mb-2">Status</label>
              <div className="flex bg-white border border-border-subtle rounded-lg overflow-hidden">
                {listingStatuses(listingFor).map((s) => (
                  <button
                    key={s}
                    onClick={() => setStatus(s)}
                    className={`flex-1 py-3 text-sm font-medium transition-colors ${
                      status === s ? 'bg-charcoal text-cream' : 'text-charcoal hover:bg-charcoal/5'
                    }`}
                  >
                    {statusLabels[s]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-charcoal mb-2">City</label>
              <input
                type="text"
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full h-12 px-4 bg-white border border-border-subtle rounded-lg text-charcoal outline-none focus:border-charcoal transition-colors"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-charcoal mb-2">Locality</label>
              <input
                type="text"
                value={locality}
                onChange={(e) => setLocality(e.target.value)}
                className="w-full h-12 px-4 bg-white border border-border-subtle rounded-lg text-charcoal outline-none focus:border-charcoal transition-colors"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-charcoal mb-2">Full Address</label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full h-12 px-4 bg-white border border-border-subtle rounded-lg text-charcoal outline-none focus:border-charcoal transition-colors"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-charcoal mb-2">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={5}
              className="w-full px-4 py-3 bg-white border border-border-subtle rounded-lg text-charcoal outline-none focus:border-charcoal transition-colors resize-none"
            />
          </div>

          {propertyType === 'PLOT' && (
            <div className="space-y-4">
              <h3 className="font-serif text-lg text-charcoal">Plot Details</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-charcoal mb-2">Plot Type</label>
                  <select
                    value={plotForm.plotType}
                    onChange={(e) => setPlotForm(prev => ({ ...prev, plotType: e.target.value }))}
                    className="w-full h-12 px-4 bg-white border border-border-subtle rounded-lg text-charcoal outline-none focus:border-charcoal transition-colors"
                  >
                    {plotForm.plotType === 'UNSPECIFIED' && <option value="UNSPECIFIED">Unspecified</option>}
                    <option value="RESIDENTIAL">Residential</option>
                    <option value="COMMERCIAL">Commercial</option>
                    <option value="AGRICULTURAL">Agricultural</option>
                    <option value="INDUSTRIAL">Industrial</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-charcoal mb-2">Area ({areaLabel(plotForm.areaUnit)})</label>
                  <input
                    type="number"
                    value={plotForm.area}
                    onChange={(e) => setPlotForm(prev => ({ ...prev, area: e.target.value }))}
                    className="w-full h-12 px-4 bg-white border border-border-subtle rounded-lg text-charcoal outline-none focus:border-charcoal transition-colors"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-charcoal mb-2">Length</label>
                  <input
                    type="number"
                    value={plotForm.length}
                    onChange={(e) => setPlotForm(prev => ({ ...prev, length: e.target.value }))}
                    className="w-full h-12 px-4 bg-white border border-border-subtle rounded-lg text-charcoal outline-none focus:border-charcoal transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-charcoal mb-2">Width</label>
                  <input
                    type="number"
                    value={plotForm.width}
                    onChange={(e) => setPlotForm(prev => ({ ...prev, width: e.target.value }))}
                    className="w-full h-12 px-4 bg-white border border-border-subtle rounded-lg text-charcoal outline-none focus:border-charcoal transition-colors"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <label className="flex items-center gap-3 bg-white border border-border-subtle rounded-lg p-4 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={plotForm.boundaryWall}
                    onChange={(e) => setPlotForm(prev => ({ ...prev, boundaryWall: e.target.checked }))}
                    className="w-4 h-4 rounded border-border-subtle text-crimson focus:ring-crimson"
                  />
                  <span className="text-sm text-charcoal">Boundary Wall</span>
                </label>
                <label className="flex items-center gap-3 bg-white border border-border-subtle rounded-lg p-4 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={plotForm.waterAvailable}
                    onChange={(e) => setPlotForm(prev => ({ ...prev, waterAvailable: e.target.checked }))}
                    className="w-4 h-4 rounded border-border-subtle text-crimson focus:ring-crimson"
                  />
                  <span className="text-sm text-charcoal">Water Available</span>
                </label>
              </div>
            </div>
          )}

          {propertyType === 'FLAT' && (
            <div className="space-y-4">
              <h3 className="font-serif text-lg text-charcoal">Flat Details</h3>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-charcoal mb-2">Bedrooms</label>
                  <div className="flex gap-2 flex-wrap">
                    {[1, 2, 3, 4, 5].map((num) => (
                      <button
                        key={num}
                        onClick={() => setFlatForm(prev => ({ ...prev, bedrooms: num }))}
                        className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                          flatForm.bedrooms === num ? 'bg-charcoal text-cream' : 'bg-white border border-border-subtle text-charcoal'
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-charcoal mb-2">Bathrooms</label>
                  <div className="flex gap-2 flex-wrap">
                    {[1, 2, 3, 4, 5].map((num) => (
                      <button
                        key={num}
                        onClick={() => setFlatForm(prev => ({ ...prev, bathrooms: num }))}
                        className={`px-4 py-2 rounded-full text-sm font-medium transition-all ${
                          flatForm.bathrooms === num ? 'bg-charcoal text-cream' : 'bg-white border border-border-subtle text-charcoal'
                        }`}
                      >
                        {num}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-charcoal mb-2">Carpet Area ({areaLabel(flatForm.areaUnit)})</label>
                  <input
                    type="number"
                    value={flatForm.carpetArea}
                    onChange={(e) => setFlatForm(prev => ({ ...prev, carpetArea: e.target.value }))}
                    className="w-full h-12 px-4 bg-white border border-border-subtle rounded-lg text-charcoal outline-none focus:border-charcoal transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-charcoal mb-2">Built-up Area ({areaLabel(flatForm.areaUnit)})</label>
                  <input
                    type="number"
                    value={flatForm.builtUpArea}
                    onChange={(e) => setFlatForm(prev => ({ ...prev, builtUpArea: e.target.value }))}
                    className="w-full h-12 px-4 bg-white border border-border-subtle rounded-lg text-charcoal outline-none focus:border-charcoal transition-colors"
                  />
                </div>
              </div>
              <div className="grid grid-cols-3 gap-4">
                <div>
                  <label className="block text-sm font-medium text-charcoal mb-2">Floor</label>
                  <input
                    type="number"
                    value={flatForm.floor}
                    onChange={(e) => setFlatForm(prev => ({ ...prev, floor: e.target.value }))}
                    className="w-full h-12 px-4 bg-white border border-border-subtle rounded-lg text-charcoal outline-none focus:border-charcoal transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-charcoal mb-2">Total Floors</label>
                  <input
                    type="number"
                    value={flatForm.totalFloors}
                    onChange={(e) => setFlatForm(prev => ({ ...prev, totalFloors: e.target.value }))}
                    className="w-full h-12 px-4 bg-white border border-border-subtle rounded-lg text-charcoal outline-none focus:border-charcoal transition-colors"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-charcoal mb-2">Age</label>
                  <input
                    type="number"
                    value={flatForm.age}
                    onChange={(e) => setFlatForm(prev => ({ ...prev, age: e.target.value }))}
                    className="w-full h-12 px-4 bg-white border border-border-subtle rounded-lg text-charcoal outline-none focus:border-charcoal transition-colors"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-charcoal mb-2">Furnishing</label>
                  <select
                    value={flatForm.furnished}
                    onChange={(e) => setFlatForm(prev => ({ ...prev, furnished: e.target.value }))}
                    className="w-full h-12 px-4 bg-white border border-border-subtle rounded-lg text-charcoal outline-none focus:border-charcoal transition-colors"
                  >
                    <option value="">Select...</option>
                    <option value="UNFURNISHED">Unfurnished</option>
                    <option value="SEMI">Semi-Furnished</option>
                    <option value="FULLY">Fully Furnished</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-charcoal mb-2">Facing</label>
                  <select
                    value={flatForm.facing}
                    onChange={(e) => setFlatForm(prev => ({ ...prev, facing: e.target.value }))}
                    className="w-full h-12 px-4 bg-white border border-border-subtle rounded-lg text-charcoal outline-none focus:border-charcoal transition-colors"
                  >
                    <option value="">Select...</option>
                    <option value="North">North</option>
                    <option value="South">South</option>
                    <option value="East">East</option>
                    <option value="West">West</option>
                  </select>
                </div>
              </div>
            </div>
          )}

          {propertyType === 'PG_ROOM' && (
            <div className="space-y-4">
              <h3 className="font-serif text-lg text-charcoal">PG Details</h3>
              <div className="grid grid-cols-2 gap-4">
                {(['totalBeds', 'availableBeds'] as const).map(field => (
                  <label key={field} className="text-sm font-medium text-charcoal">
                    {field === 'totalBeds' ? 'Total Beds' : 'Available Beds'}
                    <input type="number" min={field === 'totalBeds' ? 1 : 0}
                      value={pgForm[field]}
                      onChange={e => setPgForm(prev => ({ ...prev, [field]: e.target.value }))}
                      className="mt-2 w-full h-12 px-4 bg-white border border-border-subtle rounded-lg" />
                  </label>
                ))}
                <div>
                  <label className="block text-sm font-medium text-charcoal mb-2">Sharing Type</label>
                  <select
                    value={pgForm.sharingType}
                    onChange={(e) => setPgForm(prev => ({ ...prev, sharingType: e.target.value }))}
                    className="w-full h-12 px-4 bg-white border border-border-subtle rounded-lg text-charcoal outline-none focus:border-charcoal transition-colors"
                  >
                    <option value="SINGLE">Single</option>
                    <option value="DOUBLE">Double</option>
                    <option value="TRIPLE">Triple</option>
                    <option value="FOUR">Four</option>
                    <option value="FIVE_PLUS">5+</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-charcoal mb-2">Gender Preference</label>
                  <select
                    value={pgForm.genderPreference}
                    onChange={(e) => setPgForm(prev => ({ ...prev, genderPreference: e.target.value }))}
                    className="w-full h-12 px-4 bg-white border border-border-subtle rounded-lg text-charcoal outline-none focus:border-charcoal transition-colors"
                  >
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="ANY">Any</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-charcoal mb-2">Security Deposit</label>
                  <input
                    type="number"
                    value={pgForm.securityDeposit}
                    onChange={(e) => setPgForm(prev => ({ ...prev, securityDeposit: e.target.value }))}
                    className="w-full h-12 px-4 bg-white border border-border-subtle rounded-lg text-charcoal outline-none focus:border-charcoal transition-colors"
                  />
                </div>
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-charcoal mb-2">Amenities</label>
            <div className="flex flex-wrap gap-2">
              {getAmenityList(propertyType).map((amenity) => (
                <button
                  key={amenity}
                  onClick={() => toggleAmenity(amenity)}
                  className={`px-4 py-2 rounded-full text-sm transition-all ${
                    selectedAmenities.includes(amenity)
                      ? 'bg-charcoal text-cream'
                      : 'bg-white border border-border-subtle text-charcoal hover:border-charcoal/30'
                  }`}
                >
                  {selectedAmenities.includes(amenity) && <Check size={12} className="inline mr-1" />}
                  {amenity}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-charcoal mb-2">Photos</label>
            {images.length === 0 && <p role="alert">Add at least one photo to save changes.</p>}
            {images.length < 8 && (
              <button
                onClick={handleImageUpload}
                className="w-full py-8 border-2 border-dashed border-border-subtle rounded-xl flex flex-col items-center gap-2 hover:border-charcoal/30 transition-colors bg-white mb-3"
              >
                <Upload size={24} className="text-charcoal/30" />
                <span className="text-sm text-muted-foreground">{images.length}/8 photos</span>
              </button>
            )}
            {images.length > 0 && (
              <div className="flex gap-3 overflow-x-auto pb-2">
                {images.map((img, i) => (
                  <div key={i} className="relative shrink-0 w-20 h-20 rounded-lg overflow-hidden">
                    <Image src={img} alt={`Upload ${i + 1}`} fill className="object-cover" sizes="80px" />
                    <button
                      onClick={() => removeImage(i)}
                      className="absolute top-1 right-1 w-5 h-5 bg-charcoal/70 rounded-full flex items-center justify-center text-white"
                    >
                      <X size={10} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {submitError && (
            <div className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              {submitError}
            </div>
          )}
        </div>
      </div>

      <div className="fixed bottom-16 lg:bottom-0 left-0 right-0 z-40 bg-white border-t border-border-subtle p-4">
        <div className="max-w-2xl mx-auto flex gap-3">
          <button
            onClick={() => router.back()}
            className="flex-1 py-3.5 border-2 border-charcoal text-charcoal rounded-xl font-medium hover:bg-charcoal/5 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={isSubmitting || !title || images.length === 0}
            className="flex-1 py-3.5 bg-crimson text-white rounded-xl font-medium hover:bg-crimson/90 transition-colors disabled:opacity-40 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {isSubmitting ? (
              <Loader2 size={18} className="animate-spin" />
            ) : (
              <Save size={18} />
            )}
            {isSubmitting ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </div>
    </main>
  );
}
