set -euo pipefail
function download_asset() {
  curl -fsSL --max-time 180 --retry 2 "$1" -o "$2"
}
base=https://raw.githubusercontent.com/makehumancommunity/makehuman/a8bc2d54ff0ac92e78ff71431b1023eda42bf482/makehuman/data
download_asset "$base/3dobjs/base.obj" sample-base.obj
for a in {caucasian,african,asian}-{male,female}-young.target; do
  download_asset "$base/targets/macrodetails/$a" "$a"
done
pack=asset_packs/makehuman_system_assets/makehuman_system_assets_cc0.zip
download_asset "https://files.makehumancommunity.org/$pack" makehuman_system_assets.zip || download_asset "https://files2.makehumancommunity.org/$pack" makehuman_system_assets.zip
for name in wooden_floor_02 dark_wood concrete_floor_02; do
  download_asset "https://dl.polyhaven.org/file/ph-assets/Textures/jpg/1k/$name/${name}_diff_1k.jpg" "$name.jpg"
done
download_asset "https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/sunset_jhbcentral.jpg" sunset_jhbcentral.jpg
sha256sum --check <<'DIGESTS'
8e761e6624b8f54536409135d1636da63b32486a90d4897f84e121d144f6fb4c  sample-base.obj
92d61eeb3c164b421fd5a7c3537ee45e7e1a51de4d49bf312e19c3df2be1d8fc  african-female-young.target
894abc1fbb3d28543a51fef16f89d5d4bdf9aa2e1534413339811a3d47818b7d  african-male-young.target
095fe79694fa19e1fe98d93009ec116199bd524e081c640351a10eccf2cca1eb  asian-female-young.target
ed2e8c191cb6b87b4a2d97c80486acb2604fa549316c7aa2a738a5d5a14334dc  asian-male-young.target
118379f6e8ba9266247fdb8788a20e1df40a239f97ced0b9905bcbcc74f6e820  caucasian-female-young.target
70e228ba7164737dae664454394536fc5935fa48d333c1a97d77e2dc6eacc5f5  caucasian-male-young.target
b542127a8e25547c7c29c19f2d1d2adb9a664c80396ecd694095dbc8028a0107  makehuman_system_assets.zip
82e56941b7554ad8069d3e5fffa149165b01f52bafa2f631f1618a6cf166fd88  wooden_floor_02.jpg
d68da31655bf47024af893156a6a01a6c95bb60f55d97e2dc9bdd47be320e5b5  dark_wood.jpg
6db84a6d87dc50508b9d134d6fbd2b7e876b8081a5f43a118a249ca18de73af5  concrete_floor_02.jpg
6eb49907f8a3e19d9823616d02085a33c78c805d813fcd99ed16e9dd13f9dbfd  sunset_jhbcentral.jpg
DIGESTS
unzip -q makehuman_system_assets.zip 'hair/*'
convert sunset_jhbcentral.jpg -resize 2560 -quality 83 ../../hq/skyline.webp
convert dark_wood.jpg -resize 512 -quality 83 ../../hq/walnut.webp
convert wooden_floor_02.jpg -resize 512 -quality 83 ../../hq/parquet.webp
convert concrete_floor_02.jpg -resize 512 -quality 83 ../../hq/stone.webp
