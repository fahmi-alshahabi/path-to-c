/**
 * What each postcode area is called, the main places it covers, and where its tile sits on
 * the map. An area is the letters a postcode starts with, and is usually named after one
 * town in it, so the places matter: LL is Llandudno, but it covers Wrexham too.
 */

/** [name, places shown with the figures, more places the search box understands] */
type AreaEntry = readonly [name: string, places: string, also?: string];

export const AREAS: Readonly<Record<string, AreaEntry>> = {
  AL: ["St Albans", "Welwyn Garden City, Hatfield, Harpenden", "Welwyn"],
  B: [
    "Birmingham",
    "Solihull, Sutton Coldfield, West Bromwich, Tamworth, Redditch",
    "Oldbury, Smethwick, Halesowen, Bromsgrove, Cradley Heath, Rowley Regis",
  ],
  BA: [
    "Bath",
    "Yeovil, Trowbridge, Frome, Warminster, Radstock",
    "Shepton Mallet, Westbury, Wells, Bradford-on-Avon, Street, Glastonbury, Wincanton",
  ],
  BB: ["Blackburn", "Burnley, Accrington, Nelson, Darwen, Clitheroe", "Colne, Barnoldswick"],
  BD: ["Bradford", "Keighley, Shipley, Bingley, Skipton, Cleckheaton", "Settle"],
  BH: [
    "Bournemouth",
    "Poole, Christchurch, Ferndown, Wimborne, New Milton",
    "Ringwood, Wareham, Swanage, Verwood, Broadstone",
  ],
  BL: ["Bolton", "Bury, Farnworth, Horwich, Westhoughton"],
  BN: [
    "Brighton",
    "Hove, Eastbourne, Worthing, Littlehampton, Lewes",
    "Hailsham, Shoreham-by-Sea, Lancing, Hassocks, Arundel, Seaford, Peacehaven, Polegate, Newhaven, Pevensey",
  ],
  BR: ["Bromley", "Orpington, Beckenham, Swanley, Chislehurst", "West Wickham, Keston"],
  BS: [
    "Bristol",
    "Weston-super-Mare, Clevedon, Portishead, Keynsham, Yate",
    "Nailsea, Thornbury, Cheddar, Axbridge, Banwell, Winscombe",
  ],
  CA: [
    "Carlisle",
    "Workington, Whitehaven, Penrith, Maryport, Keswick",
    "Wigton, Cockermouth, Frizington, Appleby-in-Westmorland, Egremont, Kirkby Stephen, Cleator Moor",
  ],
  CB: ["Cambridge", "Ely, Newmarket, Haverhill, Saffron Walden", "Northstowe"],
  CF: [
    "Cardiff",
    "Bridgend, Merthyr Tydfil, Barry, Caerphilly, Pontypridd",
    "Aberdare, Porth, Tonypandy, Pontyclun, Penarth, Maesteg, Mountain Ash, Ferndale, Hengoed, Bargoed, Porthcawl, Treorchy, Cowbridge",
  ],
  CH: [
    "Chester",
    "Wirral, Birkenhead, Ellesmere Port, Wallasey, Deeside",
    "Prenton, Mold, Neston, Holywell, Buckley, Flint",
  ],
  CM: [
    "Chelmsford",
    "Harlow, Brentwood, Braintree, Bishop's Stortford, Maldon",
    "Billericay, Witham, Dunmow, Epping, Ingatestone, Ongar",
  ],
  CO: [
    "Colchester",
    "Clacton-on-Sea, Sudbury, Harwich, Halstead",
    "Manningtree, Frinton-on-Sea, Walton-on-the-Naze",
  ],
  CR: [
    "Croydon",
    "Mitcham, Thornton Heath, Purley, Coulsdon, Caterham",
    "South Croydon, Warlingham, Whyteleafe",
  ],
  CT: [
    "Canterbury",
    "Folkestone, Margate, Ramsgate, Dover, Herne Bay",
    "Deal, Whitstable, Broadstairs, Hythe, Westgate-on-Sea, Birchington, Sandwich",
  ],
  CV: [
    "Coventry",
    "Nuneaton, Rugby, Leamington Spa, Warwick, Stratford-upon-Avon",
    "Bedworth, Kenilworth, Atherstone, Southam",
  ],
  CW: ["Crewe", "Northwich, Congleton, Nantwich, Sandbach, Winsford", "Middlewich, Tarporley"],
  DA: [
    "Dartford",
    "Gravesend, Bexleyheath, Sidcup, Erith, Welling",
    "Greenhithe, Belvedere, Longfield, Bexley, Swanscombe",
  ],
  DE: [
    "Derby",
    "Burton-on-Trent, Alfreton, Swadlincote, Ilkeston, Matlock",
    "Belper, Ripley, Ashbourne, Heanor, Bakewell",
  ],
  DH: ["Durham", "Chester-le-Street, Consett, Stanley, Houghton-le-Spring"],
  DL: [
    "Darlington",
    "Bishop Auckland, Northallerton, Richmond, Newton Aycliffe, Spennymoor",
    "Crook, Catterick Garrison, Ferryhill, Barnard Castle, Shildon, Bedale, Leyburn",
  ],
  DN: [
    "Doncaster",
    "Grimsby, Scunthorpe, Cleethorpes, Gainsborough, Retford",
    "Goole, Brigg, Barton-upon-Humber, Immingham",
  ],
  DT: [
    "Dorchester",
    "Weymouth, Bridport, Blandford Forum, Sherborne, Portland",
    "Sturminster Newton, Lyme Regis, Beaminster",
  ],
  DY: [
    "Dudley",
    "Kidderminster, Stourbridge, Tipton, Brierley Hill, Kingswinford",
    "Stourport-on-Severn, Bewdley",
  ],
  E: [
    "East London",
    "Stratford, Hackney, Bethnal Green, Walthamstow, Canary Wharf",
    "Bow, Poplar, Leyton, Leytonstone, Mile End, Whitechapel, Shoreditch, East Ham, West Ham, Plaistow, Chingford, Isle of Dogs, Canning Town, Dalston, Forest Gate, Manor Park, Wapping, Tower Hamlets, Newham",
  ],
  EC: ["Central London", "The City, Clerkenwell, Farringdon", "City of London, Barbican"],
  EN: [
    "Enfield",
    "Barnet, Waltham Cross, Potters Bar, Waltham Abbey, Hoddesdon",
    "Broxbourne, Cheshunt",
  ],
  EX: [
    "Exeter",
    "Barnstaple, Bideford, Exmouth, Tiverton, Bude",
    "Okehampton, Ilfracombe, Cullompton, Honiton, Dawlish, Crediton, Sidmouth, Axminster, Holsworthy, Seaton, South Molton",
  ],
  FY: ["Blackpool", "Lytham St Annes, Fleetwood, Thornton-Cleveleys, Poulton-le-Fylde"],
  GL: [
    "Gloucester",
    "Cheltenham, Stroud, Tewkesbury, Cirencester, Lydney",
    "Dursley, Stonehouse, Coleford, Moreton-in-Marsh, Cinderford, Wotton-under-Edge, Newent, Tetbury",
  ],
  GU: [
    "Guildford",
    "Woking, Aldershot, Farnborough, Farnham, Camberley",
    "Godalming, Fleet, Alton, Petersfield, Haslemere, Bordon, Cranleigh, Sandhurst, Midhurst, Yateley",
  ],
  HA: ["Harrow", "Wembley, Edgware, Ruislip, Pinner, Stanmore", "Northwood"],
  HD: ["Huddersfield", "Brighouse, Holmfirth"],
  HG: ["Harrogate", "Ripon, Knaresborough", "Pateley Bridge"],
  HP: [
    "Hemel Hempstead",
    "High Wycombe, Aylesbury, Amersham, Chesham, Berkhamsted",
    "Beaconsfield, Tring, Princes Risborough, Great Missenden",
  ],
  HR: ["Hereford", "Leominster, Ross-on-Wye, Ledbury, Bromyard", "Kington"],
  HU: [
    "Hull",
    "Beverley, Cottingham, Hessle, Hornsea, Brough",
    "Kingston upon Hull, North Ferriby, Withernsea",
  ],
  HX: ["Halifax", "Hebden Bridge, Sowerby Bridge, Elland"],
  IG: ["Ilford", "Barking, Loughton, Chigwell, Woodford Green, Buckhurst Hill"],
  IP: [
    "Ipswich",
    "Bury St Edmunds, Felixstowe, Stowmarket, Woodbridge, Thetford",
    "Diss, Brandon, Halesworth, Saxmundham, Eye, Harleston",
  ],
  KT: [
    "Kingston upon Thames",
    "Epsom, Surbiton, Leatherhead, New Malden, Walton-on-Thames",
    "Addlestone, Weybridge, Worcester Park, Chertsey, Esher, Tadworth, Chessington, West Molesey, West Byfleet, Thames Ditton, Ashtead, Cobham",
  ],
  L: [
    "Liverpool",
    "Bootle, Ormskirk, Prescot, Kirkby, Huyton",
    "Knowsley, Maghull, Crosby, Formby",
  ],
  LA: [
    "Lancaster",
    "Barrow-in-Furness, Morecambe, Kendal, Ulverston, Windermere",
    "Carnforth, Ambleside, Millom, Dalton-in-Furness, Grange-over-Sands, Milnthorpe",
  ],
  LD: ["Llandrindod Wells", "Brecon, Builth Wells, Presteigne", "Knighton, Rhayader"],
  LE: [
    "Leicester",
    "Loughborough, Hinckley, Coalville, Market Harborough, Melton Mowbray",
    "Wigston, Oakham, Ashby-de-la-Zouch, Lutterworth",
  ],
  LL: [
    "Llandudno",
    "Wrexham, Anglesey, Rhyl, Bangor, Colwyn Bay",
    "Ynys Môn, Caernarfon, Prestatyn, Pwllheli, Abergele, Holyhead, Denbigh, Conwy, Llangollen, Ruthin, Blaenau Ffestiniog",
  ],
  LN: ["Lincoln", "Louth, Market Rasen, Mablethorpe, Horncastle", "Woodhall Spa, Alford"],
  LS: ["Leeds", "Pudsey, Wetherby, Otley, Ilkley, Morley", "Garforth, Tadcaster"],
  LU: ["Luton", "Dunstable, Leighton Buzzard, Houghton Regis"],
  M: [
    "Manchester",
    "Salford, Sale, Stretford, Urmston, Eccles",
    "Prestwich, Swinton, Middleton, Denton, Worsley, Whitefield, Atherton, Tyldesley, Didsbury",
  ],
  ME: [
    "Medway",
    "Maidstone, Gillingham, Rochester, Chatham, Sittingbourne",
    "Sheerness, Aylesford, West Malling, Faversham, Strood, Snodland",
  ],
  MK: ["Milton Keynes", "Bedford, Buckingham, Newport Pagnell", "Olney, Bletchley"],
  N: [
    "North London",
    "Islington, Tottenham, Finchley, Finsbury Park, Edmonton",
    "Highbury, Holloway, Hornsey, Muswell Hill, Crouch End, Stoke Newington, Highgate, Wood Green, Palmers Green, Southgate, Winchmore Hill, Haringey, Archway",
  ],
  NE: [
    "Newcastle upon Tyne",
    "Gateshead, South Shields, North Shields, Blyth, Ashington",
    "Wallsend, Morpeth, Whitley Bay, Washington, Cramlington, Bedlington, Hexham, Hebburn, Alnwick, Jarrow, Blaydon-on-Tyne, Tynemouth",
  ],
  NG: [
    "Nottingham",
    "Mansfield, Newark, Grantham, Sleaford, Sutton-in-Ashfield",
    "Beeston, Southwell, Arnold, West Bridgford, Hucknall",
  ],
  NN: [
    "Northampton",
    "Kettering, Wellingborough, Corby, Daventry, Rushden",
    "Towcester, Brackley, Desborough",
  ],
  NP: [
    "Newport",
    "Cwmbran, Pontypool, Ebbw Vale, Blackwood, Abergavenny",
    "Abertillery, Tredegar, Caldicot, Chepstow, Monmouth, Usk",
  ],
  NR: [
    "Norwich",
    "Great Yarmouth, Lowestoft, Dereham, Beccles, Cromer",
    "Wymondham, Attleborough, Fakenham, Bungay, Holt, North Walsham, Sheringham",
  ],
  NW: [
    "North West London",
    "Camden, Hampstead, Kilburn, Willesden, Hendon",
    "Golders Green, Cricklewood, Mill Hill, Kentish Town, St John's Wood, Colindale, Harlesden, Neasden, Swiss Cottage",
  ],
  OL: ["Oldham", "Rochdale, Ashton-under-Lyne, Heywood, Todmorden, Bacup", "Littleborough"],
  OX: [
    "Oxford",
    "Banbury, Abingdon, Didcot, Bicester, Witney",
    "Wantage, Wallingford, Kidlington, Chipping Norton, Carterton, Thame",
  ],
  PE: [
    "Peterborough",
    "King's Lynn, Boston, Spalding, Huntingdon, Wisbech",
    "St Neots, Skegness, March, Bourne, Stamford, Downham Market, St Ives, Swaffham, Hunstanton",
  ],
  PL: [
    "Plymouth",
    "St Austell, Bodmin, Saltash, Liskeard, Tavistock",
    "Launceston, Ivybridge, Wadebridge, Torpoint, Looe, Callington, Par, Yelverton, Padstow",
  ],
  PO: [
    "Portsmouth",
    "Gosport, Fareham, Chichester, Bognor Regis, Isle of Wight",
    "Southsea, Havant, Waterlooville, Newport, Ryde, Emsworth, Hayling Island, Cowes, Sandown, Ventnor, Shanklin",
  ],
  PR: ["Preston", "Chorley, Southport, Leyland"],
  RG: [
    "Reading",
    "Basingstoke, Bracknell, Newbury, Wokingham, Thatcham",
    "Hook, Tadley, Henley-on-Thames, Hungerford, Crowthorne",
  ],
  RH: [
    "Redhill",
    "Crawley, Horsham, Haywards Heath, Reigate, Dorking",
    "Horley, Burgess Hill, East Grinstead, Oxted, Pulborough, Billingshurst, Lingfield, Godstone",
  ],
  RM: [
    "Romford",
    "Dagenham, Grays, Hornchurch, Rainham, Upminster",
    "South Ockendon, Tilbury, Thurrock",
  ],
  S: [
    "Sheffield",
    "Rotherham, Chesterfield, Barnsley, Worksop, Mexborough",
    "Dronfield, Hope Valley",
  ],
  SA: [
    "Swansea",
    "Llanelli, Neath, Port Talbot, Carmarthen, Haverfordwest",
    "Ammanford, Milford Haven, Cardigan, Kidwelly, Pembroke Dock, Tenby, Pembroke, Lampeter, Fishguard",
  ],
  SE: [
    "South East London",
    "Greenwich, Lewisham, Peckham, Woolwich, Crystal Palace",
    "Bermondsey, Camberwell, Deptford, Dulwich, Eltham, Catford, Blackheath, Southwark, Sydenham, Elephant and Castle, Forest Hill, New Cross, Rotherhithe, Plumstead, Charlton, Thamesmead",
  ],
  SG: [
    "Stevenage",
    "Hitchin, Hertford, Ware, Letchworth Garden City, Royston",
    "Biggleswade, Sandy, Baldock, Shefford, Knebworth, Buntingford, Arlesey",
  ],
  SK: [
    "Stockport",
    "Macclesfield, Cheadle, Hyde, Glossop, Buxton",
    "Wilmslow, Stalybridge, High Peak, Dukinfield",
  ],
  SL: ["Slough", "Maidenhead, Windsor, Ascot, Marlow, Gerrards Cross", "Iver, Bourne End"],
  SM: ["Sutton", "Carshalton, Wallington, Morden, Banstead"],
  SN: [
    "Swindon",
    "Chippenham, Devizes, Melksham, Marlborough, Malmesbury",
    "Faringdon, Calne, Corsham, Pewsey",
  ],
  SO: ["Southampton", "Winchester, Eastleigh, Romsey, Lymington", "Stockbridge, Alresford"],
  SP: ["Salisbury", "Andover, Shaftesbury, Gillingham, Tidworth, Fordingbridge", "Ludgershall"],
  SR: ["Sunderland", "Peterlee, Seaham"],
  SS: [
    "Southend-on-Sea",
    "Basildon, Canvey Island, Benfleet, Rayleigh, Wickford",
    "Leigh-on-Sea, Westcliff-on-Sea, Stanford-le-Hope, Rochford, Hockley",
  ],
  ST: ["Stoke-on-Trent", "Stafford, Newcastle-under-Lyme, Leek, Stone, Uttoxeter"],
  SW: [
    "South West London",
    "Battersea, Brixton, Clapham, Fulham, Wimbledon",
    "Chelsea, Putney, Tooting, Wandsworth, Streatham, Balham, Stockwell, Westminster, Pimlico, Vauxhall, Earls Court, South Kensington, Barnes",
  ],
  SY: [
    "Shrewsbury",
    "Oswestry, Ludlow, Aberystwyth, Welshpool, Newtown",
    "Whitchurch, Ellesmere, Machynlleth, Church Stretton, Llanidloes, Malpas, Craven Arms, Montgomery",
  ],
  TA: [
    "Taunton",
    "Bridgwater, Minehead, Wellington, Chard, Burnham-on-Sea",
    "Highbridge, Ilminster, Langport, Crewkerne, Somerton, South Petherton, Watchet, Martock",
  ],
  TD: ["Berwick-upon-Tweed", "the part of the Galashiels area that is in England"],
  TF: ["Telford", "Market Drayton, Newport, Shifnal", "Broseley, Much Wenlock, Ironbridge"],
  TN: [
    "Tonbridge",
    "Tunbridge Wells, Ashford, Sevenoaks, Hastings, Bexhill-on-Sea",
    "St Leonards-on-Sea, Uckfield, Crowborough, Cranbrook, Heathfield, Romney Marsh, Rye, Westerham, Battle, Edenbridge, New Romney, Tenterden",
  ],
  TQ: [
    "Torquay",
    "Newton Abbot, Paignton, Totnes, Brixham, Dartmouth",
    "Torbay, Teignmouth, Kingsbridge",
  ],
  TR: [
    "Truro",
    "Penzance, Newquay, Redruth, Falmouth, Camborne",
    "Helston, Hayle, St Ives, St Columb, Penryn, Perranporth",
  ],
  TS: [
    "Teesside",
    "Middlesbrough, Stockton-on-Tees, Hartlepool, Redcar, Billingham",
    "Saltburn-by-the-Sea, Guisborough, Yarm",
  ],
  TW: [
    "Twickenham",
    "Hounslow, Staines-upon-Thames, Feltham, Richmond, Brentford",
    "Isleworth, Egham, Ashford, Sunbury-on-Thames, Hampton, Teddington, Shepperton",
  ],
  UB: ["Uxbridge", "Hayes, Southall, Greenford, Northolt, West Drayton", "Perivale, Hillingdon"],
  W: [
    "West London",
    "Ealing, Acton, Hammersmith, Chiswick, Notting Hill",
    "Shepherd's Bush, Kensington, Paddington, Maida Vale, Mayfair, Marylebone, Soho, Hanwell, Bayswater",
  ],
  WA: [
    "Warrington",
    "St Helens, Widnes, Runcorn, Altrincham, Knutsford",
    "Frodsham, Newton-le-Willows, Lymm",
  ],
  WC: ["Central London", "Holborn, Bloomsbury, Covent Garden"],
  WD: ["Watford", "Rickmansworth, Borehamwood, Bushey, Radlett", "Abbots Langley, Kings Langley"],
  WF: [
    "Wakefield",
    "Dewsbury, Pontefract, Batley, Castleford, Mirfield",
    "Knottingley, Normanton, Ossett, Liversedge, Heckmondwike",
  ],
  WN: ["Wigan", "Leigh, Skelmersdale"],
  WR: ["Worcester", "Evesham, Malvern, Droitwich, Pershore", "Tenbury Wells, Broadway"],
  WS: ["Walsall", "Cannock, Lichfield, Wednesbury, Rugeley, Burntwood"],
  WV: ["Wolverhampton", "Willenhall, Bilston, Bridgnorth"],
  YO: [
    "York",
    "Scarborough, Selby, Bridlington, Whitby, Driffield",
    "Thirsk, Filey, Malton, Pickering",
  ],
};

/**
 * One tile per area. London is stretched and the emptier parts of the country shrunk, but
 * real neighbours stay side by side wherever a square grid allows it.
 */
export const AREA_GRID: ReadonlyArray<ReadonlyArray<string | null>> = `
   .  .  .  .  .  . TD  .  .  .  .  .
   .  .  .  .  . CA NE SR  .  .  .  .
   .  .  .  .  . LA DH TS  .  .  .  .
   .  .  . FY PR BB DL HG YO  .  .  .
   .  .  . WN BL HX BD LS HU  .  .  .
   .  .  L WA  M OL HD WF DN  .  .  .
   .  . LL CH CW SK  S NG LN  .  .  .
   .  . LD SY TF ST DE LE PE  . NR  .
   .  .  . HR WV WS  B CV NN CB IP  .
   . SA CF NP WR DY OX MK LU SG CM CO
   .  .  . BS GL SN HP WD AL EN IG SS
   .  . EX TA BA RG SL HA NW  N  E RM
  TR PL TQ DT SP SO GU UB  W WC EC DA
   .  .  .  . BH  . PO TW SW SE BR ME
   .  .  .  .  .  .  . KT SM CR TN CT
   .  .  .  .  .  .  .  . RH BN  .  .
`
  .trim()
  .split("\n")
  .map((row) =>
    row
      .trim()
      .split(/\s+/)
      .map((code) => (code === "." ? null : code)),
  );

/** Counties and regions people may type instead of a town, with the areas that cover most of each. */
export const REGIONS: Readonly<Record<string, string>> = {
  Bedfordshire: "LU MK SG",
  Berkshire: "RG SL",
  Buckinghamshire: "HP MK SL",
  Cambridgeshire: "CB PE",
  Carmarthenshire: "SA",
  Ceredigion: "SA SY",
  Cheshire: "CH CW SK WA",
  Cornwall: "PL TR",
  Cotswolds: "GL OX",
  "County Durham": "DH DL SR",
  Cumbria: "CA LA",
  Denbighshire: "LL",
  Derbyshire: "DE S SK",
  Devon: "EX PL TQ",
  Dorset: "BH DT",
  "East Riding": "DN HU YO",
  "East Sussex": "BN TN",
  "East Yorkshire": "HU YO",
  Essex: "CM CO RM SS",
  Flintshire: "CH",
  Glamorgan: "CF SA",
  Gloucestershire: "BS GL",
  "Greater Manchester": "BL M OL SK WA WN",
  Gwent: "NP",
  Gwynedd: "LL",
  Hampshire: "GU PO RG SO SP",
  Herefordshire: "HR",
  Hertfordshire: "AL EN HP SG WD",
  Kent: "CT DA ME TN",
  "Lake District": "CA LA",
  Lancashire: "BB FY LA PR",
  Leicestershire: "LE",
  Lincolnshire: "DN LN NG PE",
  Merseyside: "CH L PR WA",
  "Mid Wales": "LD SY",
  Middlesex: "EN HA TW UB",
  Monmouthshire: "NP",
  Norfolk: "IP NR PE",
  "North Wales": "CH LL",
  "North Yorkshire": "DL HG YO",
  Northamptonshire: "NN",
  Northumberland: "NE TD",
  Nottinghamshire: "DN NG S",
  Oxfordshire: "OX",
  "Peak District": "DE S SK",
  Pembrokeshire: "SA",
  Powys: "LD SY",
  Rutland: "LE",
  Shropshire: "SY TF",
  Somerset: "BA BS TA",
  "South Wales": "CF NP SA",
  "South Yorkshire": "DN S",
  Staffordshire: "B DE ST WS",
  Suffolk: "CO IP NR",
  Surrey: "CR GU KT RH SM TW",
  Sussex: "BN PO RH TN",
  "Tyne and Wear": "NE SR",
  Tyneside: "NE",
  "Vale of Glamorgan": "CF",
  Wales: "CF CH LD LL NP SA SY",
  Warwickshire: "B CV",
  "West Midlands": "B CV DY WS WV",
  "West Sussex": "BN PO RH",
  "West Yorkshire": "BD HD HX LS WF",
  Wiltshire: "BA SN SP",
  Worcestershire: "B DY WR",
  Yorkshire: "BD DN HD HG HU HX LS S WF YO",
};
