import { mount, Text, View } from "nsh";
import { tr } from "../../../ui/shared/i18n";

mount(() => (
  <View>
    <Text>{tr("Sessions")}</Text>
    <Text>{tr("New terminal")}</Text>
    <Text>{tr("Applies immediately. Open terminals stay mounted.")}</Text>
    <Text>{tr("Settings")}</Text>
    <Text>{tr("locales/zh.yml")}</Text>
    <Text>{tr("Item %{count}", { count: 3 })}</Text>
    <Text>{tr("Open %{count} tabs", { count: 2 })}</Text>
  </View>
));
