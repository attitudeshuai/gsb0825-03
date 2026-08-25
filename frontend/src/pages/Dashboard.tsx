import {
  Box,
  SimpleGrid,
  Text,
  useColorModeValue,
  Heading,
  Grid,
  GridItem,
  Flex,
  Icon,
  Badge,
  HStack,
} from '@chakra-ui/react'
import { useEffect, useState } from 'react'
import { FiBox, FiCalendar, FiAlertTriangle, FiCheckCircle, FiBell } from 'react-icons/fi'
import { equipmentAPI, maintenanceAPI, repairAPI, notificationAPI } from '../services/api'

export default function Dashboard() {
  const [equipmentStats, setEquipmentStats] = useState<any>(null)
  const [maintenanceStats, setMaintenanceStats] = useState<any>(null)
  const [repairStats, setRepairStats] = useState<any>(null)
  const [notifications, setNotifications] = useState<any[]>([])

  useEffect(() => {
    loadStats()
    loadNotifications()
  }, [])

  const loadStats = async () => {
    try {
      const [eqRes, mtRes, rpRes] = await Promise.all([
        equipmentAPI.stats(),
        maintenanceAPI.stats(),
        repairAPI.stats(),
      ])
      setEquipmentStats(eqRes.data)
      setMaintenanceStats(mtRes.data)
      setRepairStats(rpRes.data)
    } catch (error) {
      console.error('加载统计数据失败', error)
    }
  }

  const loadNotifications = async () => {
    try {
      const res = await notificationAPI.list({ pageSize: 5, unreadOnly: 'true' })
      setNotifications(res.data.items || [])
    } catch (error) {
      // silently fail
    }
  }

  const statCards = [
    {
      title: '设备总数',
      value: equipmentStats?.total || 0,
      icon: FiBox,
      color: 'brand.500',
      bg: 'brand.50',
    },
    {
      title: '正常运行',
      value: equipmentStats?.normal || 0,
      icon: FiCheckCircle,
      color: 'green.500',
      bg: 'green.50',
    },
    {
      title: '待处理故障',
      value: repairStats?.pending || 0,
      icon: FiAlertTriangle,
      color: 'red.500',
      bg: 'red.50',
    },
    {
      title: '待执行保养',
      value: maintenanceStats?.pending || 0,
      icon: FiCalendar,
      color: 'orange.500',
      bg: 'orange.50',
    },
  ]

  return (
    <Box pt={{ base: '130px', md: '80px', xl: '80px' }}>
      <Heading size="lg" mb={6}>
        系统概览
      </Heading>
      <SimpleGrid columns={{ base: 1, md: 2, xl: 4 }} gap="20px" mb="20px">
        {statCards.map((card, index) => (
          <StatCard key={index} {...card} />
        ))}
      </SimpleGrid>

      <Grid templateColumns={{ base: '1fr', xl: 'repeat(2, 1fr)' }} gap="20px">
        <GridItem colSpan={1}>
          <Box
            bg={useColorModeValue('white', 'gray.700')}
            borderRadius="lg"
            p={6}
            boxShadow="sm"
          >
            <Heading size="md" mb={4}>
              设备状态分布
            </Heading>
            <SimpleGrid columns={3} gap={4}>
              <StatusItem label="正常" value={equipmentStats?.normal || 0} color="green" />
              <StatusItem label="预警" value={equipmentStats?.warning || 0} color="yellow" />
              <StatusItem label="故障" value={equipmentStats?.fault || 0} color="red" />
              <StatusItem label="保养中" value={equipmentStats?.maintenance || 0} color="blue" />
              <StatusItem label="已报废" value={equipmentStats?.scrapped || 0} color="gray" />
            </SimpleGrid>
          </Box>
        </GridItem>
        <GridItem colSpan={1}>
          <Box
            bg={useColorModeValue('white', 'gray.700')}
            borderRadius="lg"
            p={6}
            boxShadow="sm"
          >
            <Heading size="md" mb={4}>
              报修单状态
            </Heading>
            <SimpleGrid columns={3} gap={4}>
              <StatusItem label="待派单" value={repairStats?.pending || 0} color="gray" />
              <StatusItem label="已派单" value={repairStats?.assigned || 0} color="blue" />
              <StatusItem label="维修中" value={repairStats?.inProgress || 0} color="orange" />
              <StatusItem label="已完成" value={repairStats?.completed || 0} color="green" />
              <StatusItem label="已取消" value={repairStats?.cancelled || 0} color="gray" />
            </SimpleGrid>
          </Box>
        </GridItem>
      </Grid>

      <Grid templateColumns={{ base: '1fr', xl: 'repeat(2, 1fr)' }} gap="20px" mt="20px">
        <GridItem colSpan={1}>
          <Box
            bg={useColorModeValue('white', 'gray.700')}
            borderRadius="lg"
            p={6}
            boxShadow="sm"
          >
            <Heading size="md" mb={4}>
              保养计划状态
            </Heading>
            <SimpleGrid columns={3} gap={4}>
              <StatusItem label="待执行" value={maintenanceStats?.pending || 0} color="orange" />
              <StatusItem label="执行中" value={maintenanceStats?.inProgress || 0} color="blue" />
              <StatusItem label="已完成" value={maintenanceStats?.completed || 0} color="green" />
              <StatusItem label="已取消" value={maintenanceStats?.cancelled || 0} color="gray" />
            </SimpleGrid>
          </Box>
        </GridItem>
        <GridItem colSpan={1}>
          <Box
            bg={useColorModeValue('white', 'gray.700')}
            borderRadius="lg"
            p={6}
            boxShadow="sm"
          >
            <Flex align="center" mb={4}>
              <Icon as={FiBell} mr={2} color="orange.500" />
              <Heading size="md">最新提醒</Heading>
            </Flex>
            {notifications.length === 0 ? (
              <Text color="gray.500" fontSize="sm" py={4} textAlign="center">
                暂无未读提醒
              </Text>
            ) : (
              <SimpleGrid columns={1} gap={3}>
                {notifications.map((n: any) => (
                  <Box
                    key={n.id}
                    p={3}
                    bg={useColorModeValue('blue.50', 'blue.900')}
                    borderRadius="md"
                  >
                    <HStack mb={1}>
                      <Badge
                        colorScheme={
                          n.type === 'maintenance_overdue' ? 'red' :
                          n.type === 'maintenance_due' ? 'orange' : 'blue'
                        }
                        fontSize="10px"
                      >
                        {n.type === 'maintenance_due' ? '即将到期' :
                         n.type === 'maintenance_overdue' ? '已逾期' : '通知'}
                      </Badge>
                      <Text fontWeight="bold" fontSize="sm">{n.title}</Text>
                    </HStack>
                    <Text fontSize="xs" color="gray.600" noOfLines={2}>
                      {n.content}
                    </Text>
                  </Box>
                ))}
              </SimpleGrid>
            )}
          </Box>
        </GridItem>
      </Grid>
    </Box>
  )
}

function StatCard({ title, value, icon, color, bg }: any) {
  return (
    <Box
      bg={useColorModeValue('white', 'gray.700')}
      borderRadius="lg"
      p={5}
      boxShadow="sm"
    >
      <Flex justify="space-between">
        <Box flex="1">
          <Text fontSize="sm" color="gray.500" fontWeight="medium">
            {title}
          </Text>
          <Text fontSize="3xl" fontWeight="bold">
            {value}
          </Text>
        </Box>
        <Box
          display="flex"
          alignItems="center"
          justifyContent="center"
          w="50px"
          h="50px"
          bg={bg}
          borderRadius="lg"
        >
          <Icon as={icon} w={6} h={6} color={color} />
        </Box>
      </Flex>
    </Box>
  )
}

function StatusItem({ label, value, color }: any) {
  const colorMap: any = {
    green: 'green.500',
    red: 'red.500',
    yellow: 'yellow.500',
    blue: 'blue.500',
    orange: 'orange.500',
    gray: 'gray.500',
  }

  return (
    <Flex align="center">
      <Box
        w="3"
        h="3"
        borderRadius="full"
        bg={colorMap[color]}
        mr="3"
      />
      <Box>
        <Text fontSize="sm" color="gray.500">
          {label}
        </Text>
        <Text fontSize="lg" fontWeight="bold">
          {value}
        </Text>
      </Box>
    </Flex>
  )
}
